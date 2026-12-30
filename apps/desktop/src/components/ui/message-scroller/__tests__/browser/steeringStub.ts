/**
 * Stands in for the preload API: events never fire, reads stay pending, and
 * the staged queue answers after a short IPC delay, its event first.
 */
export const IPC_DELAY_MS = 12;

export const stagedQueue = {
  messages: [] as string[],
  publish: (_messages: string[]): void => undefined,
};

export const SESSION = {
  id: "session-a",
  createdAt: "2000-01-01T00:00:00.000Z",
  updatedAt: "2000-01-01T00:00:00.000Z",
  messageCount: 1,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function installPineStub(extra: Record<string, unknown> = {}): void {
  const answers: Record<string, unknown> = {
    loadSessionMessages: async () => ({ hasMore: false, messages: [] }),
    resumeSession: async () => ({ session: SESSION }),
    promptSession: async ({ message }: { message: string }) => {
      await sleep(IPC_DELAY_MS);
      stagedQueue.messages = [...stagedQueue.messages, message];
      stagedQueue.publish(stagedQueue.messages);
      return { accepted: true, session: SESSION };
    },
    dequeueSteering: async ({ message }: { message: string }) => {
      await sleep(IPC_DELAY_MS);
      const index = stagedQueue.messages.indexOf(message);
      stagedQueue.messages = stagedQueue.messages.filter(
        (_, at) => at !== index,
      );
      stagedQueue.publish(stagedQueue.messages);
      await sleep(1);
      return { message, removed: index >= 0 };
    },
    ...extra,
  };
  /** Any other member is a call that never answers, or a group of such calls. */
  const standIn = (members: object): object =>
    new Proxy(members, {
      get: (target, name) => {
        if (typeof name !== "string" || name === "then") return undefined;
        if (Object.hasOwn(target, name)) return Reflect.get(target, name);
        if (/^on[A-Z]/.test(name)) return () => () => undefined;
        return standIn(() => new Promise(() => undefined));
      },
    });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: standIn(answers),
  });
}
