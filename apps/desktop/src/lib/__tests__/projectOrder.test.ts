import { describe, expect, it } from "vitest";
import { arrangeProjects, ReorderGeometry } from "@/lib/projectOrder";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";

const ids = (...values: string[]) => values.map((id) => ({ id }));

describe("arrangeProjects", () => {
  it("keeps the recent order without an arranged one", () => {
    const projects = ids("a", "b");
    expect(arrangeProjects(projects, null)).toBe(projects);
  });

  it("puts new projects first, below the workspace, and skips deleted ones", () => {
    const none = TEMPORARY_WORKSPACE_PROJECT_ID;
    expect(
      arrangeProjects(ids(none, "new", "a", "b", "c"), ["c", "gone", "a", "b"]),
    ).toEqual(ids(none, "new", "c", "a", "b"));
  });
});

describe("ReorderGeometry", () => {
  // "b" is tall; dragged, it folds to 30px. Gaps are 2px.
  const geometry = new ReorderGeometry(
    [
      { id: "a", top: 10, height: 50 },
      { id: "b", top: 62, height: 200 },
      { id: "c", top: 264, height: 100 },
    ],
    "b",
    30,
    2,
  );

  it("closes up below the folded project", () => {
    expect([...geometry.offsets(1)]).toEqual([
      ["a", 0],
      ["c", -170],
    ]);
  });

  it("opens the gap where the project would land", () => {
    expect([...geometry.offsets(0)]).toEqual([
      ["a", 32],
      ["c", -170],
    ]);
    expect([...geometry.offsets(2)]).toEqual([
      ["a", 0],
      ["c", -202],
    ]);
    expect(geometry.order(0)).toEqual(["b", "a", "c"]);
    expect(geometry.order(2)).toEqual(["a", "c", "b"]);
  });

  it("picks the nearest slot and stays within the list", () => {
    expect(
      [0, 35, 37, 112, 114, 900].map((top) => geometry.slotAt(top)),
    ).toEqual([0, 0, 1, 1, 2, 2]);
    expect(geometry.clamp(-50)).toBe(10);
    expect(geometry.clamp(900)).toBe(164);
  });
});
