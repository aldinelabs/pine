import { z } from "zod";
import type {
  AgentDefaultId,
  AgentDefaultValue,
  FollowedAgentDefaults,
} from "./agentDefaults";
import type { PineModelCatalog } from "./models";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "./octavo";
import type { OctavoChangeNote } from "./octavoContent";

/** The work Octavo names a model for: the chat, tasks, images, screening. */
const TASKS = ["title", "approval", "prompt", "translation"] as const;
export type OctavoWork =
  "chat" | "image" | "decisions" | (typeof TASKS)[number];

const LineupSchema = z.object({
  /** The names of all models by kind and id; a kind without any is absent. */
  models: z.record(z.string(), z.record(z.string(), z.string())),
  /** The id of the model for each kind of work. */
  work: z.record(z.string(), z.string()),
  /** Aldine's defaults, for the settings that follow them. */
  settings: z.record(z.string(), z.union([z.string(), z.boolean()])),
});
/** What Octavo offers and recommends at one time. */
export type OctavoLineup = z.infer<typeof LineupSchema>;

export interface LineupModel {
  id: string;
  name: string;
}

export type OctavoChange =
  | {
      type: "swap";
      work: OctavoWork[];
      from: LineupModel;
      to: LineupModel;
      /** Octavo no longer has the old model at all. */
      isGone: boolean;
    }
  | {
      type: "setting";
      id: AgentDefaultId;
      from: AgentDefaultValue;
      to: AgentDefaultValue;
    }
  | { type: "joined" | "left"; model: LineupModel };

/** Undefined for nothing, and for what this Pine cannot read. */
export function parseOctavoLineup(
  saved: string | null,
): OctavoLineup | undefined {
  try {
    return LineupSchema.safeParse(JSON.parse(saved ?? "")).data;
  } catch {
    return undefined;
  }
}

/** The line-up by a catalog. Test models are nobody's business but their users'. */
export function octavoLineup(
  catalog: PineModelCatalog,
  settings: FollowedAgentDefaults = {},
): OctavoLineup {
  const ofOctavo = <Entry extends { providerId: string; isTest?: boolean }>(
    entries: readonly Entry[] = [],
  ) =>
    entries.filter(
      ({ providerId, isTest }) =>
        providerId === OCTAVO_ACCOUNT_PROVIDER_ID && !isTest,
    );
  const chat = ofOctavo(catalog.models);
  const image = ofOctavo(catalog.imageModels);
  const decisions = ofOctavo(catalog.decisionsModels);
  const kinds = {
    chat,
    image,
    video: ofOctavo(catalog.videoModels),
    decisions,
  };
  // The first of a kind is its default.
  const work: Record<OctavoWork, string | undefined> = {
    chat: chat.find(({ specialized }) => !specialized)?.id,
    image: image[0]?.id,
    decisions: decisions[0]?.id,
    ...(Object.fromEntries(
      TASKS.map((task) => [
        task,
        chat.find(({ recommendedFor }) => recommendedFor?.includes(task))?.id,
      ]),
    ) as Record<(typeof TASKS)[number], string | undefined>),
  };
  return {
    models: Object.fromEntries(
      Object.entries(kinds).flatMap(([kind, models]) =>
        models.length > 0
          ? [[kind, Object.fromEntries(models.map((m) => [m.id, m.name]))]]
          : [],
      ),
    ),
    work: Object.fromEntries(
      Object.entries(work).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    ),
    settings,
  };
}

/** `next`, with what is not known at the moment as it was in `seen`. */
export function mergeOctavoLineup(
  seen: OctavoLineup,
  next: OctavoLineup,
): OctavoLineup {
  return {
    models: { ...seen.models, ...next.models },
    work: { ...seen.work, ...next.work },
    settings: next.settings,
  };
}

/**
 * What changed for the person since `seen`. A list that could not be read, and
 * work or a setting that is known only on one side, is no change.
 */
export function octavoChanges(
  seen: OctavoLineup,
  next: OctavoLineup,
): OctavoChange[] {
  const names = (lineup: OctavoLineup) =>
    Object.assign({}, ...Object.values(lineup.models)) as Partial<
      Record<string, string>
    >;
  const [oldNames, newNames] = [names(seen), names(next)];
  const model = (id: string): LineupModel => ({
    id,
    name: newNames[id] ?? oldNames[id] ?? id,
  });

  const swaps = new Map<string, Extract<OctavoChange, { type: "swap" }>>();
  for (const [work, to] of Object.entries(next.work)) {
    const from = seen.work[work];
    if (from === undefined || from === to) continue;
    const key = JSON.stringify([from, to]);
    const swap = swaps.get(key);
    if (swap) swap.work.push(work as OctavoWork);
    else
      swaps.set(key, {
        type: "swap",
        work: [work as OctavoWork],
        from: model(from),
        to: model(to),
        isGone: newNames[from] === undefined,
      });
  }

  const settings = Object.entries(next.settings).flatMap(
    ([id, to]): OctavoChange[] => {
      const from = seen.settings[id];
      return from === undefined || from === to
        ? []
        : [{ type: "setting", id: id as AgentDefaultId, from, to }];
    },
  );

  const swapped = [...swaps.values()];
  const missingIn = (
    type: "joined" | "left",
    there: OctavoLineup,
    here: OctavoLineup,
    isShown: (id: string) => boolean,
  ): OctavoChange[] =>
    Object.entries(there.models).flatMap(([kind, models]) => {
      const others = here.models[kind];
      return Object.keys(models)
        .filter((id) => others && !Object.hasOwn(others, id) && !isShown(id))
        .map((id) => ({ type, model: model(id) }));
    });
  return [
    ...swapped,
    ...settings,
    ...missingIn("joined", next, seen, (id) =>
      swapped.some(({ to }) => to.id === id),
    ),
    ...missingIn("left", seen, next, (id) =>
      swapped.some(({ from }) => from.id === id),
    ),
  ];
}

/** Why it changed, each sentence once; most changes come without a note. */
export function notesOfChange(
  notes: readonly OctavoChangeNote[],
  change: OctavoChange,
): string[] {
  const { subjects, from, to } =
    change.type === "swap"
      ? { subjects: change.work, from: change.from.id, to: change.to.id }
      : change.type === "setting"
        ? {
            subjects: [change.id],
            from: String(change.from),
            to: String(change.to),
          }
        : {
            subjects: [undefined],
            from: change.type === "left" ? change.model.id : undefined,
            to: change.type === "joined" ? change.model.id : undefined,
          };
  const found = subjects.flatMap((subject) => {
    const note = notes.find(
      (candidate) =>
        (candidate.subject === undefined || candidate.subject === subject) &&
        (candidate.from === undefined || candidate.from === from) &&
        (candidate.to === undefined || candidate.to === to),
    );
    return note ? [note.text] : [];
  });
  return [...new Set(found)];
}
