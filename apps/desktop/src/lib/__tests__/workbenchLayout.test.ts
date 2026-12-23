import { describe, expect, it } from "vitest";
import {
  DEFAULT_WORKBENCH_LAYOUT,
  applyWorkbenchCommand,
  closePanel,
  openPanel,
  parseWorkbenchLayout,
  presentInWorkbench,
  setWorkbenchOpen,
  type WorkbenchLayout,
} from "../workbenchLayout";

const closed: WorkbenchLayout = { ...DEFAULT_WORKBENCH_LAYOUT };
const single: WorkbenchLayout = {
  ...closed,
  open: true,
  top: "artifacts",
  bottom: null,
};

describe("workbench layout", () => {
  it("opens a panel in the first free card", () => {
    expect(openPanel(single, "preview")).toMatchObject({
      open: true,
      top: "artifacts",
      bottom: "preview",
    });
    expect(
      openPanel({ ...closed, top: null, bottom: null }, "preview"),
    ).toMatchObject({ open: true, top: "preview", bottom: null });
  });

  it("keeps a visible panel in place, or swaps it to the requested card", () => {
    const both = { ...single, bottom: "preview" as const };
    expect(openPanel(both, "preview")).toMatchObject({
      top: "artifacts",
      bottom: "preview",
    });
    expect(openPanel(both, "preview", "top")).toMatchObject({
      top: "preview",
      bottom: "artifacts",
    });
    // A hidden panel takes over the requested card.
    expect(openPanel(single, "preview", "top")).toMatchObject({
      top: "preview",
      bottom: null,
    });
  });

  it("moves the remaining card up and closes with the last card", () => {
    const both = { ...single, bottom: "preview" as const };
    expect(closePanel(both, "artifacts")).toMatchObject({
      open: true,
      top: "preview",
      bottom: null,
    });
    // Closing the last card leaves the default cards for the next opening.
    expect(closePanel({ ...single, top: "tasks", split: 70 }, "tasks")).toEqual(
      DEFAULT_WORKBENCH_LAYOUT,
    );
    const preview = { target: { source: "presented", path: "/tmp/a.pdf" } };
    expect(
      closePanel(
        { ...single, top: "preview", preview } as WorkbenchLayout,
        "preview",
      ),
    ).toEqual({ ...DEFAULT_WORKBENCH_LAYOUT, preview });
    expect(closePanel(both)).toMatchObject({ open: false, top: "artifacts" });
    expect(closePanel(single, "preview")).toBe(single);
  });

  it("arranges both cards at once and clamps the split", () => {
    expect(
      applyWorkbenchCommand(closed, {
        kind: "arrange",
        top: null,
        bottom: "preview",
        split: 95,
      }),
    ).toMatchObject({ open: true, top: "preview", bottom: null, split: 80 });
    expect(
      applyWorkbenchCommand(single, {
        kind: "arrange",
        top: "preview",
        bottom: "preview",
      }),
    ).toMatchObject({ top: "preview", bottom: null });
    expect(
      applyWorkbenchCommand(single, {
        kind: "arrange",
        top: null,
        bottom: null,
      }),
    ).toMatchObject({ open: false });
  });

  it("shows presented files in the preview card", () => {
    const preview = {
      target: { source: "presented" as const, path: "/tmp/report.pdf" },
      toolCallId: "call-1",
    };
    expect(presentInWorkbench(closed, preview)).toMatchObject({
      open: true,
      top: "artifacts",
      bottom: "preview",
      preview,
    });
  });

  it("keeps the file tree when a new preview card opens", () => {
    const preview = {
      target: {
        source: "project" as const,
        projectId: "p1",
        folderId: "f1",
        relativePath: "notes.md",
      },
    };
    const browsing = { ...single, bottom: "files" as const };
    expect(presentInWorkbench(browsing, preview)).toMatchObject({
      top: "preview",
      bottom: "files",
    });
    expect(
      presentInWorkbench({ ...single, top: "files" }, preview),
    ).toMatchObject({ top: "files", bottom: "preview" });
    expect(
      presentInWorkbench({ ...browsing, top: "preview" }, preview),
    ).toMatchObject({ top: "preview", bottom: "files", preview });
  });

  it("falls back to the default card when opening an empty workbench", () => {
    expect(
      setWorkbenchOpen({ ...closed, top: null, bottom: null }, true),
    ).toMatchObject({ open: true, top: "artifacts" });
  });

  it("restores a submitted artifact's path with its preview", () => {
    const preview = {
      target: { source: "presented" as const, path: "/tmp/report.pdf" },
      toolCallId: "submit-1",
      artifactPath: "/tmp/report.pdf",
      path: "/tmp/report.pdf",
    };
    expect(
      parseWorkbenchLayout(
        JSON.parse(JSON.stringify({ ...DEFAULT_WORKBENCH_LAYOUT, preview })),
      )?.preview,
    ).toEqual(preview);
    expect(
      parseWorkbenchLayout({
        ...DEFAULT_WORKBENCH_LAYOUT,
        preview: { ...preview, artifactPath: 3, path: 3 },
      })?.preview,
    ).toEqual({ target: preview.target, toolCallId: "submit-1" });
  });

  it("drops malformed stored layouts", () => {
    expect(parseWorkbenchLayout("nope")).toBeNull();
    expect(
      parseWorkbenchLayout({
        open: true,
        top: "bogus",
        bottom: "preview",
        split: "wide",
        preview: { target: { source: "presented" } },
      }),
    ).toEqual({
      open: true,
      top: "preview",
      bottom: null,
      split: 50,
      preview: null,
    });
  });

  it("drops the retired todo card from stored layouts", () => {
    expect(
      parseWorkbenchLayout({
        open: true,
        top: "todos",
        bottom: "tasks",
        split: 40,
      }),
    ).toMatchObject({ open: true, top: "tasks", bottom: null });
    expect(
      parseWorkbenchLayout({ open: true, top: "todos", bottom: null }),
    ).toMatchObject({ open: false, top: null, bottom: null });
  });

  it("restores a wide column in full, and a dragged one as it was", () => {
    const stored = { ...single, width: 340 };
    expect(parseWorkbenchLayout(stored)?.width).toBe(720);
    expect(
      parseWorkbenchLayout({ ...stored, width: 560, widthByUser: true }),
    ).toMatchObject({ width: 560, widthByUser: true });
    expect(parseWorkbenchLayout({ ...single, width: "wide" })).toEqual(single);
  });
});
