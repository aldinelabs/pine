import { describe, expect, it } from "vitest";
import {
  CROP_SIDE,
  MAX_CROPS_PER_PAGE,
  MAX_IMAGES,
  PAGE_SIDE,
  planAreaImages,
  planCrops,
  type AreaRect,
} from "../plan";

const size = { width: 2_000, height: 2_000 };
const box = (x: number, y: number, width = 0.1, height = 0.1): AreaRect => ({
  x,
  y,
  width,
  height,
});
const boxesOf = (boxes: AreaRect[], most = MAX_CROPS_PER_PAGE) =>
  planCrops({ ...size, boxes }, most).map((crop) => crop.boxes);

describe("planCrops", () => {
  it("crops one area with a margin inside the page", () => {
    const [crop] = planCrops({ ...size, boxes: [box(0, 0.4)] }, 4);
    expect(crop.frame.x).toBe(0);
    expect(crop.frame.y).toBeLessThan(0.4);
    expect(crop.frame.y + crop.frame.height).toBeGreaterThan(0.5);
  });

  it("shares a crop between areas that overlap or touch, not distant ones", () => {
    expect(boxesOf([box(0.1, 0.1), box(0.8, 0.8), box(0.15, 0.15)])).toEqual([
      [0, 2],
      [1],
    ]);
    expect(boxesOf([box(0.1, 0.1), box(0.21, 0.1)])).toEqual([[0, 1]]);
  });

  it("keeps a small area apart from a large one that would shrink it", () => {
    const page = { width: 8_000, height: 8_000 };
    const boxes = [box(0.1, 0.1, 0.5, 0.5), box(0.2, 0.2, 0.02, 0.02)];
    expect(planCrops({ ...page, boxes }, 4).map((crop) => crop.boxes)).toEqual([
      [0],
      [1],
    ]);
  });

  it("merges the closest areas once a page has too many", () => {
    const boxes = Array.from({ length: 12 }, (_, index) =>
      box((index % 4) * 0.25, Math.floor(index / 4) * 0.33, 0.04, 0.04),
    );
    const crops = boxesOf(boxes);
    expect(crops.length).toBeLessThanOrEqual(MAX_CROPS_PER_PAGE);
    expect(new Set(crops.flat()).size).toBe(crops.flat().length);
  });

  it("makes no crop of most of the page", () => {
    expect(boxesOf([box(0.05, 0.05, 0.9, 0.9)])).toEqual([]);
  });
});

describe("planAreaImages", () => {
  const page = { ...size, boxes: [box(0.1, 0.1), box(0.6, 0.6)] };
  const count = (pages: number) => {
    const plans = planAreaImages(Array.from({ length: pages }, () => page));
    return {
      plans,
      images: plans.reduce((sum, plan) => sum + plan.crops.length + 1, 0),
    };
  };

  it("shows a page larger when an area on it has no crop", () => {
    expect(count(1).plans[0].pageSide).toBe(PAGE_SIDE);
    const [whole] = planAreaImages([{ ...size, boxes: [box(0, 0, 1, 1)] }]);
    expect(whole).toEqual({ crops: [], pageSide: CROP_SIDE });
  });

  it("drops crops, never pages, to stay within the most images", () => {
    expect(count(6).images).toBe(18);
    for (const pages of [7, 10, 15, 20])
      expect(count(pages).images).toBeLessThanOrEqual(MAX_IMAGES);
    const many = count(50);
    expect(many.images).toBe(50);
    expect(many.plans.every((plan) => plan.pageSide === CROP_SIDE)).toBe(true);
  });
});
