import { describe, expect, it } from "vitest";
import {
  completeOctavoContent,
  fetchOctavoContent,
  fillOctavoContent,
  parseOctavoContent,
  type OctavoContent,
} from "..";
import { FAKE_CONTENT } from "../testing";

const read = (change: object) =>
  parseOctavoContent({ ...FAKE_CONTENT, ...change });
const content = parseOctavoContent(FAKE_CONTENT)!;
const BUILT_IN = {
  ...completeOctavoContent(undefined, content as OctavoContent),
  plans: [
    {
      id: "plus",
      name: "Built in",
      paid: true,
      timesFree: 2,
      usage: "Twice",
      prices: null,
    },
  ],
};

describe("Octavo's content", () => {
  it("keeps what clients show and ignores the rest", () => {
    const { locale: _locale, ...shown } = FAKE_CONTENT;
    expect(content).toEqual(shown);
    expect(read({ novelty: 1 })).toEqual(content);
  });

  it.each([undefined, null, "x", [], {}, { plans: [], notes: 3 }])(
    "makes nothing of %j",
    (body) => expect(parseOctavoContent(body)).toBeUndefined(),
  );

  it("fills single gaps from the older content, in the new order", () => {
    const answer = read({
      plans: [
        { id: "max", name: "Max", paid: true, prices: null },
        { id: "plus", name: 3, paid: "yes", timesFree: null, usage: null },
        { id: "plus", name: "Twice" },
        { name: "No id" },
      ],
      modelNotices: { other: "Other", retains_data: 4 },
      usageHints: { lowPercent: 120, fastFactor: 3, littleLeftPercent: "1" },
    })!;
    const filled = fillOctavoContent(answer, content);
    expect(filled.plans).toEqual([
      { id: "max", name: "Max", paid: true, prices: null },
      {
        ...content.plans?.find(({ id }) => id === "plus"),
        timesFree: null,
        usage: null,
      },
    ]);
    expect(filled.modelNotices).toEqual({
      retains_data: "Kept for a time",
      other: "Other",
    });
    expect(filled.usageHints).toEqual({
      ...FAKE_CONTENT.usageHints,
      fastFactor: 3,
    });
  });

  it("hides a note that is missing, but not all of them for want of any", () => {
    expect(
      fillOctavoContent(read({ notes: { credits: "New" } })!, content).notes,
    ).toEqual({ planValue: null, planPrice: null, credits: "New" });
    expect(
      fillOctavoContent(read({ notes: undefined })!, content).notes,
    ).toEqual(content.notes);
  });

  it("reads which plan opens what, and drops a rule no longer stated", () => {
    const ruled = read({
      features: {
        projectSync: {
          minPlan: "plus",
          notice: "On the Plus plan and above",
          storageBytes: { plus: 5, pro: 20, max: "much" },
        },
        pineCloud: { minPlan: "pro" },
        novelty: { minPlan: "max" },
      },
      models: [
        { id: "fish-1", name: "Fish", kind: "text", notices: [] },
        {
          id: "fish:fast",
          name: "Fish (Fast)",
          kind: "text",
          notices: ["plan_pro", 3],
          minPlan: "pro",
        },
      ],
    })!;
    expect(ruled.features).toEqual({
      projectSync: {
        minPlan: "plus",
        notice: "On the Plus plan and above",
        storageBytes: { plus: 5, pro: 20 },
      },
      pineCloud: { minPlan: "pro", notice: null },
    });
    expect(ruled.models).toEqual([
      {
        id: "fish:fast",
        name: "Fish (Fast)",
        kind: "text",
        notices: ["plan_pro"],
        minPlan: "pro",
      },
    ]);
    // The file that keeps an answer is read the same way.
    expect(parseOctavoContent(JSON.parse(JSON.stringify(ruled)))).toEqual(
      ruled,
    );
    const later = completeOctavoContent(
      fillOctavoContent(content, ruled),
      BUILT_IN,
    );
    expect(later.features).toEqual({});
    expect(later.models).toEqual([]);
  });

  it("takes over the notes on changes, without one it cannot read", () => {
    const note = { from: "old", text: "Why" };
    const answer = read({
      changeNotes: [
        note,
        { ...note, to: 3 },
        { text: "Fits everything" },
        { to: "new" },
        "x",
      ],
    })!;
    expect(answer.changeNotes).toEqual([note]);
    expect(
      fillOctavoContent(read({ changeNotes: [] })!, answer).changeNotes,
    ).toEqual([]);
    expect(
      fillOctavoContent(read({ changeNotes: undefined })!, answer).changeNotes,
    ).toEqual([note]);
  });

  it("uses the built-in copy last, and leaves out a plan without a name", () => {
    expect(completeOctavoContent(undefined, BUILT_IN)).toBe(BUILT_IN);
    const plans = (served: object[]) =>
      completeOctavoContent(parseOctavoContent({ plans: served }), BUILT_IN)
        .plans;
    expect(plans([{ id: "new" }, { id: "plus" }])).toEqual(BUILT_IN.plans);
    expect(plans([{ id: "new" }])).toEqual(BUILT_IN.plans);
  });

  it("is asked for without a token and held as long as Octavo says", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const ask = (response: Response) =>
      fetchOctavoContent("https://o.example", "zh-CN", (url, init) => {
        asked.push([url, init]);
        return Promise.resolve(response);
      });
    const headers = { "Cache-Control": "public, max-age=60" };
    await expect(
      ask(Response.json(FAKE_CONTENT, { headers })),
    ).resolves.toEqual({ content, maxAgeMs: 60_000 });
    expect((await ask(Response.json(FAKE_CONTENT))).maxAgeMs).toBe(300_000);
    expect(asked[0]?.[0]).toBe("https://o.example/v1/content?locale=zh-CN");
    expect(new Headers(asked[0]?.[1]?.headers).has("authorization")).toBe(
      false,
    );
    await expect(ask(new Response("<p>", { status: 200 }))).rejects.toThrow();
    await expect(ask(new Response("", { status: 503 }))).rejects.toThrow();
  });
});
