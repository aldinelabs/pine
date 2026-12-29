/** A rectangle in fractions (0–1) of the page it is on. */
export interface AreaRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One page's captured picture, in pixels, and the areas boxed on it. */
export interface AreaPage {
  width: number;
  height: number;
  boxes: readonly AreaRect[];
}

export interface AreaCrop {
  /** What the crop shows: its areas with a margin around them. */
  frame: AreaRect;
  /** Indexes into the page's boxes. */
  boxes: number[];
}

export interface AreaPagePlan {
  crops: AreaCrop[];
  /** Longest side of the picture of the whole page, in pixels. */
  pageSide: number;
}

/**
 * Most images one send makes while the comments are on fewer pages than
 * this. Every page always gets its picture, so more pages make more images:
 * one each, without crops.
 */
export const MAX_IMAGES = 20;
/** Most crops one page gets, however many areas are boxed on it. */
export const MAX_CROPS_PER_PAGE = 4;
/** Longest side of a crop, within what models look at without shrinking. */
export const CROP_SIDE = 1_568;
/** Longest side of a page's picture when crops show its details. */
export const PAGE_SIDE = 1_024;
/** Crops covering more of the page than this add nothing to its picture. */
const WHOLE_PAGE_SHARE = 0.5;
/** Two crops merge when the joint one is at most this much larger than both. */
const COMPACT_GROWTH = 1.25;
/** Merging may not shrink an area's details below this share of its own crop. */
const KEPT_DETAIL = 0.6;

type Size = Pick<AreaPage, "width" | "height">;

function union(a: AreaRect, b: AreaRect): AreaRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

function overlaps(a: AreaRect, b: AreaRect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

const share = (rect: AreaRect) => rect.width * rect.height;

function longestSide(rect: AreaRect, page: Size): number {
  return Math.max(rect.width * page.width, rect.height * page.height);
}

/** How much a crop is shrunk to fit its longest side; 1 when it is not. */
function cropScale(rect: AreaRect, page: Size): number {
  return Math.min(1, CROP_SIDE / longestSide(rect, page));
}

/** An area with a margin, so what it cuts through can be recognized. */
function withMargin(box: AreaRect, page: Size): AreaRect {
  const margin = Math.max(
    longestSide(box, page) * 0.08,
    Math.max(page.width, page.height) * 0.01,
  );
  const x = Math.max(0, box.x - margin / page.width);
  const y = Math.max(0, box.y - margin / page.height);
  return {
    x,
    y,
    width: Math.min(1, box.x + box.width + margin / page.width) - x,
    height: Math.min(1, box.y + box.height + margin / page.height) - y,
  };
}

function belongTogether(a: AreaRect, b: AreaRect, page: Size): boolean {
  const joint = union(a, b);
  const detail = Math.max(cropScale(a, page), cropScale(b, page));
  if (cropScale(joint, page) < detail * KEPT_DETAIL) return false;
  return (
    overlaps(a, b) || share(joint) <= (share(a) + share(b)) * COMPACT_GROWTH
  );
}

function merge(crops: AreaCrop[], first: number, second: number): AreaCrop[] {
  const a = crops[first];
  const b = crops[second];
  return [
    ...crops.filter((_, index) => index !== first && index !== second),
    {
      frame: union(a.frame, b.frame),
      boxes: [...a.boxes, ...b.boxes].sort((x, y) => x - y),
    },
  ];
}

/** The pair whose joint crop adds the least surrounding page, if any fits. */
function closestPair(
  crops: readonly AreaCrop[],
  fits: (a: AreaRect, b: AreaRect) => boolean,
): [number, number] | undefined {
  let best: [number, number] | undefined;
  let least = Infinity;
  for (let i = 0; i < crops.length; i += 1)
    for (let j = i + 1; j < crops.length; j += 1) {
      const a = crops[i].frame;
      const b = crops[j].frame;
      if (!fits(a, b)) continue;
      const added = share(union(a, b)) - share(a) - share(b);
      if (added < least) {
        least = added;
        best = [i, j];
      }
    }
  return best;
}

/** The crops of one page: areas that overlap or sit close share one. */
export function planCrops(page: AreaPage, most: number): AreaCrop[] {
  if (most <= 0) return [];
  let crops: AreaCrop[] = page.boxes.map((box, index) => ({
    frame: withMargin(box, page),
    boxes: [index],
  }));
  for (;;) {
    const pair =
      closestPair(crops, (a, b) => belongTogether(a, b, page)) ??
      (crops.length > most ? closestPair(crops, () => true) : undefined);
    if (!pair) break;
    crops = merge(crops, ...pair);
  }
  return crops
    .filter((crop) => share(crop.frame) < WHOLE_PAGE_SHARE)
    .sort((a, b) => a.boxes[0] - b.boxes[0]);
}

/**
 * Which images show the boxed areas: one picture of each page with all its
 * boxes marked, and crops of the areas. The more pages there are, the fewer
 * crops each gets, down to none.
 */
export function planAreaImages(pages: readonly AreaPage[]): AreaPagePlan[] {
  let crops: AreaCrop[][] = [];
  for (let most = MAX_CROPS_PER_PAGE; most >= 0; most -= 1) {
    crops = pages.map((page) => planCrops(page, most));
    const images = crops.reduce((sum, list) => sum + list.length + 1, 0);
    if (images <= MAX_IMAGES) break;
  }
  return pages.map((page, index) => {
    const own = crops[index];
    const covered = new Set(own.flatMap((crop) => crop.boxes));
    return {
      crops: own,
      // An area without a crop has only the page's picture to show it.
      pageSide: covered.size === page.boxes.length ? PAGE_SIDE : CROP_SIDE,
    };
  });
}
