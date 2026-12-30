import { describe, expect, it } from "vitest";
import type { PineModelCatalog } from "../models";
import {
  mergeOctavoLineup,
  notesOfChange,
  octavoChanges,
  octavoLineup,
  parseOctavoLineup,
} from "../octavoLineup";

type Entry = Record<string, unknown> & { id: string };
const model = (id: string, extra: object = {}): Entry => ({
  id,
  name: id.toUpperCase(),
  providerId: "octavo-account",
  ...extra,
});
const catalog = (models: Entry[], other: object = {}) =>
  ({ providers: [], models, ...other }) as unknown as PineModelCatalog;
const small = (id: string, ...recommendedFor: string[]) =>
  model(id, { recommendedFor, specialized: true });

const before = octavoLineup(
  catalog([model("oak"), small("fir", "title", "prompt")], {
    imageModels: [model("ink")],
  }),
  { approvalStrategy: "model", memoryEnabled: true },
);

describe("Octavo's line-up", () => {
  it("has the first of a kind as its default, and no test or foreign model", () => {
    const lineup = octavoLineup(
      catalog(
        [
          model("else", { providerId: "openai" }),
          model("secret", { isTest: true, recommendedFor: ["title"] }),
          small("fir", "title"),
          model("oak"),
          model("elm"),
        ],
        { videoModels: [model("reel")], decisionsModels: [model("judge")] },
      ),
    );
    expect(lineup.work).toEqual({
      chat: "oak",
      title: "fir",
      decisions: "judge",
    });
    expect(lineup.models).toEqual({
      chat: { fir: "FIR", oak: "OAK", elm: "ELM" },
      video: { reel: "REEL" },
      decisions: { judge: "JUDGE" },
    });
  });

  it("puts work together that goes from one model to the same other", () => {
    const now = octavoLineup(
      catalog([model("elm"), model("oak"), small("yew", "title", "prompt")], {
        imageModels: [model("ink"), model("dye")],
      }),
      { approvalStrategy: "decisions", memoryEnabled: true },
    );
    expect(octavoChanges(before, now)).toEqual([
      {
        type: "swap",
        work: ["chat"],
        from: { id: "oak", name: "OAK" },
        to: { id: "elm", name: "ELM" },
        isGone: false,
      },
      {
        type: "swap",
        work: ["title", "prompt"],
        from: { id: "fir", name: "FIR" },
        to: { id: "yew", name: "YEW" },
        isGone: true,
      },
      {
        type: "setting",
        id: "approvalStrategy",
        from: "model",
        to: "decisions",
      },
      { type: "joined", model: { id: "dye", name: "DYE" } },
    ]);
  });

  it("tells a model that left, with the name it had", () => {
    const now = octavoLineup(catalog([model("oak")]));
    expect(octavoChanges(before, now)).toEqual([
      { type: "left", model: { id: "fir", name: "FIR" } },
    ]);
  });

  it("takes neither a missing list nor a setting of the person's for a change", () => {
    const now = octavoLineup(
      catalog([model("oak"), small("fir", "title", "prompt")], {
        decisionsModels: [model("judge")],
      }),
      { memoryEnabled: true },
    );
    expect(octavoChanges(before, now)).toEqual([]);
    const merged = mergeOctavoLineup(before, now);
    expect(merged.work).toMatchObject({ image: "ink", decisions: "judge" });
    expect(merged.settings).toEqual({ memoryEnabled: true });
  });

  it("reads what it saved, and nothing else", () => {
    expect(parseOctavoLineup(JSON.stringify(before))).toEqual(before);
    for (const saved of [null, "", "{", "[]", '{"models":3}'])
      expect(parseOctavoLineup(saved)).toBeUndefined();
  });
});

describe("a note on a change", () => {
  const swap = {
    type: "swap" as const,
    work: ["title" as const, "prompt" as const],
    from: { id: "fir", name: "FIR" },
    to: { id: "yew", name: "YEW" },
    isGone: true,
  };

  it("goes with a change that has all it names, once", () => {
    const notes = (...given: object[]) =>
      notesOfChange(
        given.map((note) => ({ text: "Why", ...note })),
        swap,
      );
    expect(notes({ to: "yew" }, { to: "yew", text: "Later" })).toEqual(["Why"]);
    expect(notes({ from: "fir", to: "yew", subject: "prompt" })).toEqual([
      "Why",
    ]);
    expect(notes({ from: "oak", to: "yew" })).toEqual([]);
    expect(notes({ to: "yew", subject: "image" })).toEqual([]);
    expect(
      notes(
        { to: "yew", subject: "title", text: "Titles" },
        { to: "yew", subject: "prompt", text: "Prompts" },
      ),
    ).toEqual(["Titles", "Prompts"]);
  });

  it("can be about a setting, and a model that comes or goes", () => {
    const media = {
      type: "setting" as const,
      id: "tools.media" as const,
      from: true,
      to: false,
    };
    const note = { subject: "tools.media", to: "false", text: "Why" };
    expect(notesOfChange([note], media)).toEqual(["Why"]);
    const oak = { id: "oak", name: "OAK" };
    const gone = [{ from: "oak", text: "Retired" }];
    expect(notesOfChange(gone, { type: "left", model: oak })).toEqual([
      "Retired",
    ]);
    expect(notesOfChange(gone, { type: "joined", model: oak })).toEqual([]);
  });
});
