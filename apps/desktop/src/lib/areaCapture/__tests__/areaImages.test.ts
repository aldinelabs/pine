import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildAreaImages, type CapturedArea } from "..";
import { renderAreaImages, type AreaPicture } from "../picture";

vi.mock("../picture", async (original) => ({
  ...(await original<typeof import("../picture")>()),
  renderAreaImages: vi.fn((_picture: AreaPicture, images: unknown[]) =>
    Promise.resolve(images.map(() => new Blob(["image"]))),
  ),
}));
const picture = (content: string, width = 2_000): AreaPicture => ({
  blob: new Blob([content]),
  width,
  height: width,
});
const area = (
  id: string,
  x: number,
  overrides: Partial<CapturedArea> = {},
): CapturedArea => ({
  id,
  rect: { x, y: x, width: 0.1, height: 0.1 },
  page: "page 1",
  picture: picture("same"),
  ...overrides,
});
beforeEach(() => {
  vi.mocked(renderAreaImages).mockClear();
});

describe("buildAreaImages", () => {
  it("sends one area as a crop and its page, without numbers", async () => {
    const { files, uses } = await buildAreaImages([area("a", 0.1)]);
    expect(files.map(({ kind, ids }) => [kind, ids])).toEqual([
      ["page", ["a"]],
      ["area", ["a"]],
    ]);
    expect(uses.get("a")).toEqual({ area: 1, page: 0 });
  });

  it("puts all areas of a page on one numbered picture", async () => {
    const { files, uses } = await buildAreaImages([
      area("a", 0.1),
      area("b", 0.15),
      area("c", 0.7),
    ]);
    expect(files.map(({ kind, numbers }) => [kind, numbers])).toEqual([
      ["page", [1, 2, 3]],
      ["area", [1, 2]],
      ["area", [3]],
    ]);
    expect(uses.get("b")).toEqual({ area: 1, page: 0, boxNumber: 2 });
    expect(uses.get("c")).toEqual({ area: 2, page: 0, boxNumber: 3 });
  });

  it("uses the sharpest picture of a page drawn at two zoom levels", async () => {
    const sharp = picture("zoomed in", 4_000);
    const { files } = await buildAreaImages([
      area("a", 0.1),
      area("b", 0.7, { picture: sharp }),
    ]);
    expect(files.filter(({ kind }) => kind === "page")).toHaveLength(1);
    expect(vi.mocked(renderAreaImages).mock.calls[0][0]).toBe(sharp);
  });

  it("keeps pages, and different looks of one page, apart", async () => {
    const { files } = await buildAreaImages([
      area("a", 0.1),
      area("b", 0.1, { page: "page 2" }),
      area("c", 0.1, { picture: picture("diff") }),
    ]);
    expect(files.filter(({ kind }) => kind === "page")).toHaveLength(3);
  });
});
