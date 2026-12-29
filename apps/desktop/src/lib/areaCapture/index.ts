import type { AreaRect } from "./plan";
import { CROP_SIDE, planAreaImages } from "./plan";
import { renderAreaImages, samePicture, type AreaPicture } from "./picture";

/** A boxed area and the picture of its page taken when it was drawn. */
export interface CapturedArea {
  id: string;
  rect: AreaRect;
  /** Names the page, in one version of the file. */
  page: string;
  picture: AreaPicture;
}

export interface AreaImageFile {
  blob: Blob;
  /** The whole page, or a crop of the areas. */
  kind: "area" | "page";
  /** The areas it shows. */
  ids: string[];
  /** Their numbers on the page, when it has several. */
  numbers: number[];
}

/** Which images show an area, as indexes into the files. */
export interface AreaImageUse {
  area?: number;
  page: number;
  /** The area's number in both images, when the page has several. */
  boxNumber?: number;
}

interface PageAreas {
  page: string;
  picture: AreaPicture;
  areas: CapturedArea[];
}

/** Areas on the same page as it looked, under its sharpest picture. */
async function byPage(areas: readonly CapturedArea[]): Promise<PageAreas[]> {
  const pages: PageAreas[] = [];
  for (const area of areas) {
    let found: PageAreas | undefined;
    for (const candidate of pages)
      if (
        candidate.page === area.page &&
        (await samePicture(candidate.picture, area.picture))
      ) {
        found = candidate;
        break;
      }
    if (!found) {
      pages.push({ page: area.page, picture: area.picture, areas: [area] });
      continue;
    }
    found.areas.push(area);
    if (area.picture.width > found.picture.width) found.picture = area.picture;
  }
  return pages;
}

/**
 * The images a set of boxed areas is sent with: each page once with all its
 * boxes, and crops, shared by areas that overlap or sit close.
 */
export async function buildAreaImages(
  areas: readonly CapturedArea[],
): Promise<{ files: AreaImageFile[]; uses: Map<string, AreaImageUse> }> {
  const pages = await byPage(areas);
  const plans = planAreaImages(
    pages.map(({ picture, areas: own }) => ({
      width: picture.width,
      height: picture.height,
      boxes: own.map(({ rect }) => rect),
    })),
  );
  const files: AreaImageFile[] = [];
  const uses = new Map<string, AreaImageUse>();
  // One page at a time: a decoded page can take tens of megabytes.
  for (const [index, { picture, areas: own }] of pages.entries()) {
    const plan = plans[index];
    const several = own.length > 1;
    const marksOf = (boxes: readonly number[]) =>
      boxes.map((box) => ({
        rect: own[box].rect,
        ...(several ? { number: box + 1 } : {}),
      }));
    const all = own.map((_, box) => box);
    const shown = [all, ...plan.crops.map((crop) => crop.boxes)];
    const blobs = await renderAreaImages(picture, [
      {
        frame: { x: 0, y: 0, width: 1, height: 1 },
        side: plan.pageSide,
        marks: marksOf(all),
      },
      ...plan.crops.map((crop) => ({
        frame: crop.frame,
        side: CROP_SIDE,
        marks: marksOf(crop.boxes),
      })),
    ]);
    const first = files.length;
    blobs.forEach((blob, image) =>
      files.push({
        blob,
        kind: image ? "area" : "page",
        ids: shown[image].map((box) => own[box].id),
        numbers: several ? shown[image].map((box) => box + 1) : [],
      }),
    );
    own.forEach(({ id }, box) => {
      const crop = plan.crops.findIndex(({ boxes }) => boxes.includes(box));
      uses.set(id, {
        ...(crop >= 0 ? { area: first + 1 + crop } : {}),
        page: first,
        ...(several ? { boxNumber: box + 1 } : {}),
      });
    });
  }
  return { files, uses };
}
