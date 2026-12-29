import { describe, expect, it } from "vitest";
import type { BackgroundTaskSnapshot } from "@pine/pi-background-tasks";
import type { PineContentBlock, PineToolCall } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import {
  createStandardTranscriptLayout,
  layoutStandardTurn,
  standardItemsSignature,
  type StandardItem,
} from "../standardTranscript";

function assistant(
  id: string,
  blocks: PineContentBlock[],
  status: PineTranscriptMessage["status"] = "complete",
): PineTranscriptMessage {
  return { createdAt: "", id, role: "assistant", status, blocks };
}

function user(id: string): PineTranscriptMessage {
  return {
    createdAt: "",
    id,
    role: "user",
    status: "complete",
    blocks: [{ type: "text", text: "hi" }],
  };
}

function tool(
  id: string,
  status: PineToolCall["status"] = "complete",
): PineContentBlock {
  return {
    type: "toolCall",
    toolCall: { id, name: "read", status, input: { path: `/${id}.ts` } },
  };
}

const notices: [string, PineContentBlock][] = [
  [
    "background process",
    {
      type: "backgroundTask",
      task: {
        id: "b1",
        name: "Watch build",
        status: "completed",
      } as BackgroundTaskSnapshot,
    },
  ],
  [
    "sub-session",
    {
      type: "sessionNotice",
      notice: { sessionId: "s1", projectId: "p", state: "finished" },
    },
  ],
];

function work(items: readonly StandardItem[] | undefined) {
  const item = items?.find((entry) => entry.kind === "work");
  if (item?.kind !== "work") throw new Error("no work block");
  return item.segment;
}

describe("layoutStandardTurn", () => {
  it("says in the live block that a failed request is tried again", () => {
    const error = {
      message: "Connection error.",
      retrying: { attempt: 1, maxAttempts: 3 },
    };
    const failed: PineContentBlock = { type: "error", error };
    const turn = [assistant("a1", [tool("t1")]), assistant("a2", [failed])];
    const [work] = layoutStandardTurn(turn, true).get("a1")!;
    expect(work).toMatchObject({
      segment: { live: true, activity: { kind: "retrying", error } },
    });
    expect(layoutStandardTurn(turn, true).get("a2")).toEqual([]);

    // Without work before it, and once it is final, it stands on its own.
    expect(
      layoutStandardTurn([assistant("a2", [failed])], true).get("a2"),
    ).toMatchObject([{ kind: "block" }]);
    const ended = assistant("a2", [
      { type: "error", error: { message: error.message } },
    ]);
    expect(layoutStandardTurn([turn[0], ended], true).get("a2")).toMatchObject([
      { kind: "block" },
    ]);
  });

  it("folds a finished turn's work into one block before its answer", () => {
    const turn = [
      assistant("a1", [
        { type: "thinking", thinking: "Plan" },
        { type: "text", text: "Looking." },
        tool("t1"),
      ]),
      assistant("a2", [tool("t2"), { type: "text", text: "Done." }]),
    ];
    const items = layoutStandardTurn(turn, false);
    const segment = work(items.get("a1"));
    expect(segment.live).toBe(false);
    expect(segment.entries.map((entry) => entry.kind)).toEqual([
      "thinking",
      "text",
      "tool",
      "tool",
    ]);
    expect(segment.activity).toBeUndefined();
    expect(items.get("a2")).toEqual([
      { kind: "block", key: "text:1", index: 1 },
    ]);
  });

  it("names the latest step and the latest text while the turn works", () => {
    const turn = [
      assistant("a1", [
        { type: "text", text: "First." },
        tool("t1"),
        { type: "text", text: "Second." },
        tool("t2", "running"),
      ]),
    ];
    const segment = work(layoutStandardTurn(turn, true).get("a1"));
    expect(segment.live).toBe(true);
    expect(segment.activity).toMatchObject({ kind: "tool", key: "a1:3" });
    expect(segment.note).toMatchObject({ text: "Second." });
  });

  it("keeps the latest text when a steering message cuts the work off", () => {
    const layout = createStandardTranscriptLayout();
    const before = assistant("a1", [
      { type: "text", text: "First." },
      tool("t1"),
      { type: "text", text: "Second." },
      tool("t2"),
    ]);
    expect(work(layout([before], true).get(before)?.items).note?.text).toBe(
      "Second.",
    );
    const after = assistant("a2", [tool("t3", "running")], "streaming");
    const rows = layout([before, user("u2"), after], true);
    const segment = work(rows.get(before)?.items);
    expect(segment.live).toBe(false);
    expect(segment.note).toMatchObject({ key: "a1:2", text: "Second." });
    expect(work(rows.get(after)?.items).note).toBeUndefined();
  });

  it("drops the latest text once an answer or a stop ends the work", () => {
    const steps: PineContentBlock[] = [
      { type: "text", text: "Looking." },
      tool("t1"),
    ];
    for (const end of [
      { type: "text", text: "Done." },
      { type: "error", error: { message: "Failed" } },
    ] satisfies PineContentBlock[]) {
      const turn = [assistant("a1", [...steps, end])];
      expect(
        work(layoutStandardTurn(turn, false).get("a1")).note,
      ).toBeUndefined();
    }
  });

  it.each(notices)(
    "shows a %s notice on its own and keeps the text above it",
    (_, notice) => {
      const turn = [
        assistant("a1", [{ type: "text", text: "Waiting." }, tool("t1")]),
        assistant("n1", [notice]),
      ];
      const cutOff = layoutStandardTurn(turn, true);
      expect(work(cutOff.get("a1"))).toMatchObject({
        live: false,
        note: { key: "a1:0", text: "Waiting." },
      });
      expect(cutOff.get("n1")).toEqual([
        { kind: "block", key: `${notice.type}:0`, index: 0 },
      ]);

      // The work after it has its own block, and the text stays once done.
      turn.push(assistant("a2", [tool("t2"), { type: "text", text: "Done." }]));
      const done = layoutStandardTurn(turn, false);
      expect(work(done.get("a1")).note?.text).toBe("Waiting.");
      expect(work(done.get("a2")).entries).toHaveLength(1);
      expect(work(done.get("a2")).note).toBeUndefined();
    },
  );

  it.each(notices)(
    "keeps an answer shown when a %s notice wakes the agent again",
    (_, notice) => {
      const turn = [
        assistant("a1", [tool("t1")]),
        assistant("a2", [
          { type: "thinking", thinking: "Sum up" },
          { type: "text", text: "Started it." },
        ]),
        assistant("n1", [notice]),
        assistant("a3", [tool("t2", "running")], "streaming"),
      ];
      const items = layoutStandardTurn(turn, true);
      expect(items.get("a2")).toEqual([
        { kind: "block", key: "text:1", index: 1 },
      ]);
      expect(work(items.get("a1")).live).toBe(false);
      expect(work(items.get("a3")).live).toBe(true);
    },
  );

  it("leaves out a tool call until its arguments are complete", () => {
    const turn = [
      assistant(
        "a1",
        [tool("t1", "running"), tool("t2", "pending")],
        "streaming",
      ),
    ];
    const segment = work(layoutStandardTurn(turn, true).get("a1"));
    expect(segment.entries).toHaveLength(1);
    expect(segment.activity).toEqual({ kind: "preparing", key: "a1:1" });
  });

  it("keeps the calls a message makes before its latest one", () => {
    const parallel = (
      blocks: PineContentBlock[],
      status: "streaming" | "complete" = "streaming",
      ...after: PineTranscriptMessage[]
    ) =>
      work(
        layoutStandardTurn(
          [
            assistant("a0", [tool("t0")]),
            assistant("a1", blocks, status),
          ].concat(after),
          true,
        ).get("a0"),
      ).parallel?.map(({ key }) => key);
    // One call, written or not: only the latest step shows.
    expect(parallel([tool("t1", "pending")])).toBeUndefined();
    expect(parallel([tool("t1", "running")], "complete")).toBeUndefined();
    // The next one is being written: the first is complete.
    expect(parallel([tool("t1", "pending"), tool("t2", "pending")])).toEqual([
      "a1:0",
    ]);
    const three = [tool("t1"), tool("t2", "running"), tool("t3", "running")];
    expect(parallel(three, "complete")).toEqual(["a1:0", "a1:1"]);
    // Thinking between the calls of one message keeps them.
    expect(parallel([...three, { type: "thinking", thinking: "Hmm" }])).toEqual(
      ["a1:0", "a1:1", "a1:2"],
    );
    // The model's next message does not.
    expect(
      parallel(
        three,
        "complete",
        assistant("a2", [{ type: "thinking", thinking: "So" }], "streaming"),
      ),
    ).toBeUndefined();
    expect(
      work(layoutStandardTurn([assistant("a1", three)], false).get("a1"))
        .parallel,
    ).toBeUndefined();
  });

  it("says a tool call is being written, not the thinking before it", () => {
    const blocks = [
      { type: "thinking" as const, thinking: "Hmm" },
      tool("t1", "pending"),
    ];
    const activity = (status: "streaming" | "complete") =>
      work(
        layoutStandardTurn([assistant("a1", blocks, status)], true).get("a1"),
      ).activity;
    expect(activity("streaming")).toEqual({ kind: "preparing", key: "a1:1" });
    // Once written, the call itself is the step.
    expect(activity("complete")).toMatchObject({ kind: "tool", key: "a1:1" });
  });

  it("streams text after the last step in the live block", () => {
    const turn = [
      assistant("a1", [tool("t1")]),
      assistant("a2", [{ type: "text", text: "The answ" }], "streaming"),
    ];
    const items = layoutStandardTurn(turn, true);
    const segment = work(items.get("a1"));
    expect(segment.live).toBe(true);
    expect(segment.activity).toMatchObject({ kind: "writing" });
    expect(segment.draft).toMatchObject({ key: "a2:0", text: "The answ" });
    expect(items.get("a2")).toEqual([]);
  });

  it("shows the written answer below the block once the message ends", () => {
    const turn = [
      assistant("a1", [tool("t1")]),
      assistant("a2", [{ type: "text", text: "The answer." }]),
    ];
    const items = layoutStandardTurn(turn, true);
    expect(work(items.get("a1")).live).toBe(false);
    expect(items.get("a2")).toEqual([
      { kind: "block", key: "text:0", index: 0 },
    ]);
  });

  it("moves streamed text into the block once more work follows", () => {
    const turn = [
      assistant("a1", [tool("t1")]),
      assistant(
        "a2",
        [{ type: "text", text: "Checking more." }, tool("t2", "pending")],
        "streaming",
      ),
    ];
    const items = layoutStandardTurn(turn, true);
    const segment = work(items.get("a1"));
    // The note keeps the key the text had while it streamed.
    expect(segment.note).toMatchObject({ key: "a2:0", text: "Checking more." });
    expect(segment.draft).toBeUndefined();
    expect(items.get("a2")).toEqual([]);
  });

  it("shows thinking only once it has ended", () => {
    const turn = [
      assistant("a1", [{ type: "thinking", thinking: "Hmm" }], "streaming"),
    ];
    const segment = work(layoutStandardTurn(turn, true).get("a1"));
    expect(segment.entries).toEqual([]);
    expect(segment.activity).toMatchObject({
      kind: "thinking",
      active: true,
      text: "Hmm",
    });
  });

  it("keeps a progress report and starts a new block after it", () => {
    const turn = [
      assistant("a1", [
        tool("t1"),
        { type: "text", text: "Found it.", report: true },
        tool("t2", "running"),
      ]),
    ];
    const items = layoutStandardTurn(turn, true).get("a1")!;
    expect(items.map((item) => item.kind)).toEqual(["work", "block", "work"]);
    expect(items[0].kind === "work" && items[0].segment.live).toBe(false);
    expect(items[2].kind === "work" && items[2].segment.live).toBe(true);
  });

  it("keeps text before a report in the block, which the report closes", () => {
    const turn = [
      assistant("a1", [tool("t1")]),
      assistant(
        "a2",
        [
          { type: "text", text: "Half done." },
          { type: "text", text: "So far: 3.", report: true },
        ],
        "streaming",
      ),
    ];
    const items = layoutStandardTurn(turn, true);
    const segment = work(items.get("a1"));
    expect(segment.live).toBe(false);
    expect(segment.closedByReport).toBe(true);
    expect(segment.entries.at(-1)).toMatchObject({ text: "Half done." });
    expect(items.get("a2")).toEqual([
      { kind: "block", key: "text:1", index: 1 },
    ]);
  });

  it("keeps the text as a note while the report has no content yet", () => {
    const turn = [
      assistant("a1", [tool("t1")]),
      assistant(
        "a2",
        [
          { type: "text", text: "Half done." },
          { type: "text", text: "", report: true },
        ],
        "streaming",
      ),
    ];
    const segment = work(layoutStandardTurn(turn, true).get("a1"));
    expect(segment.live).toBe(true);
    expect(segment.note).toMatchObject({ key: "a2:0", text: "Half done." });
    expect(segment.draft).toBeUndefined();
  });

  it("gives history's thinking time to the message's first thinking run", () => {
    const message = {
      ...assistant("a1", [
        { type: "thinking", thinking: "First" },
        tool("t1"),
        { type: "thinking", thinking: "Second" },
      ]),
      thinkingDurationMs: 3_000,
    };
    const segment = work(layoutStandardTurn([message], false).get("a1"));
    expect(
      segment.entries.flatMap((entry) =>
        entry.kind === "thinking" ? [entry.durationMs] : [],
      ),
    ).toEqual([3_000, undefined]);
  });
});

describe("createStandardTranscriptLayout", () => {
  it("keeps the same rows for turns that did not change", () => {
    const layout = createStandardTranscriptLayout();
    const u1 = user("u1");
    const a1 = assistant("a1", [tool("t1")]);
    const before = layout([u1, a1], true);
    expect(before.has(u1)).toBe(false);
    const next = [u1, a1, user("u2"), assistant("a2", [tool("t2", "running")])];
    const after = layout(next, true);
    // a1's turn was live and now is not: laid out again.
    expect(work(after.get(a1)?.items).live).toBe(false);
    const again = layout(next, true);
    expect(again.get(a1)).toBe(after.get(a1));
    expect(again.get(next[3])).toBe(after.get(next[3]));
  });

  it("notes which rows follow a message of their turn", () => {
    const layout = createStandardTranscriptLayout();
    const a1 = assistant("a1", [tool("t1")]);
    const a2 = assistant("a2", [{ type: "text", text: "Done." }]);
    const rows = layout([user("u1"), a1, a2], false);
    expect(rows.get(a1)?.followsAssistant).toBe(false);
    expect(rows.get(a2)?.followsAssistant).toBe(true);
  });

  it("signs the review state of the calls a block shows", () => {
    const layout = createStandardTranscriptLayout();
    const a1 = assistant("a1", [tool("t1")]);
    const rows = layout([a1, assistant("a2", [tool("t2")])], false);
    expect(
      standardItemsSignature(rows.get(a1)?.items, new Set(["t2"]), new Set()),
    ).toBe("r:t2\n");
  });
});
