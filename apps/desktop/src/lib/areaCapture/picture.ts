import type { AreaRect } from "./plan";
import { fetchDataUrl, snapshotSvg } from "./domSnapshot";

/** A page, slide or image as it looked when an area was boxed on it. */
export interface AreaPicture {
  blob: Blob;
  width: number;
  height: number;
}

/** Largest picture kept, in pixels. */
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 8_192;
/** Pictures up to this size are kept lossless. */
const LOSSLESS_PIXELS = 6_000_000;
/** Drawings and laid-out pages have no pixels of their own; they get these. */
const VECTOR_SIDE = 2_560;
/** Small areas are enlarged to this side, but not beyond `MAX_ENLARGE`. */
const MIN_CROP_SIDE = 512;
const MAX_ENLARGE = 4;
const MARK_COLOR = "#ff0055";

type Paint = (context: CanvasRenderingContext2D) => void;

function fit(width: number, height: number, scale = 1) {
  const allowed = Math.min(
    scale,
    MAX_SIDE / Math.max(width, height),
    Math.sqrt(MAX_PIXELS / (width * height)),
  );
  return {
    width: Math.max(1, Math.round(width * allowed)),
    height: Math.max(1, Math.round(height * allowed)),
  };
}

function draw(
  { width, height }: { width: number; height: number },
  paint: Paint,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable.");
  context.imageSmoothingQuality = "high";
  paint(context);
  return canvas;
}

function encode(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The image is not encodable.")),
      type,
      quality,
    ),
  );
}

async function toPicture(canvas: HTMLCanvasElement): Promise<AreaPicture> {
  const { width, height } = canvas;
  const blob = await (width * height <= LOSSLESS_PIXELS
    ? encode(canvas, "image/png")
    : encode(canvas, "image/webp", 0.95));
  return { blob, width, height };
}

/** What transparent parts of an element are seen against. */
function backdrop(element: Element): string {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    if (color && color !== "transparent" && !/[,/]\s*0\s*\)$/.test(color))
      return color;
  }
  return "#ffffff";
}

function fill(context: CanvasRenderingContext2D, color: string): void {
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.fillStyle = color;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** An image at its own resolution, read again so its pixels can be used. */
async function captureImage(element: HTMLImageElement): Promise<AreaPicture> {
  const color = backdrop(element);
  const box = element.getBoundingClientRect();
  const image = await loadImage(
    await fetchDataUrl(element.currentSrc || element.src),
  );
  const vector = image.src.startsWith("data:image/svg+xml");
  const size = vector
    ? fit(box.width, box.height, VECTOR_SIDE / Math.max(box.width, box.height))
    : fit(image.naturalWidth, image.naturalHeight);
  return toPicture(
    draw(size, (context) => {
      fill(context, color);
      context.drawImage(image, 0, 0, size.width, size.height);
    }),
  );
}

/** Whether canvases are all there is to see in an element. */
function drawnOnCanvas(element: Element): boolean {
  return (
    element.querySelector("canvas") !== null &&
    element.querySelector("img, svg") === null &&
    !element.textContent?.trim()
  );
}

function captureCanvases(element: Element): Promise<AreaPicture> {
  const box = element.getBoundingClientRect();
  const layers = [
    ...(element instanceof HTMLCanvasElement ? [element] : []),
    ...element.querySelectorAll("canvas"),
  ]
    .map((canvas) => ({ canvas, rect: canvas.getBoundingClientRect() }))
    .filter(({ canvas, rect }) => canvas.width && rect.width && rect.height);
  if (!layers.length) throw new Error("The page is not drawn yet.");
  const density = Math.max(
    ...layers.map(({ canvas, rect }) => canvas.width / rect.width),
  );
  const size = fit(box.width, box.height, density);
  const scaleX = size.width / box.width;
  const scaleY = size.height / box.height;
  return toPicture(
    draw(size, (context) => {
      fill(context, backdrop(element));
      for (const { canvas, rect } of layers)
        context.drawImage(
          canvas,
          (rect.left - box.left) * scaleX,
          (rect.top - box.top) * scaleY,
          rect.width * scaleX,
          rect.height * scaleY,
        );
    }),
  );
}

/** The element's size as laid out, before the zoom that scales it. */
function layoutSize(element: Element): { width: number; height: number } {
  if (element instanceof HTMLElement && element.offsetWidth)
    return { width: element.offsetWidth, height: element.offsetHeight };
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
}

async function captureMarkup(
  element: HTMLElement | SVGElement,
): Promise<AreaPicture> {
  const color = backdrop(element);
  const layout = layoutSize(element);
  const image = await loadImage(await snapshotSvg(element, layout));
  const size = fit(
    layout.width,
    layout.height,
    VECTOR_SIDE / Math.max(layout.width, layout.height),
  );
  return toPicture(
    draw(size, (context) => {
      fill(context, color);
      context.drawImage(image, 0, 0, size.width, size.height);
    }),
  );
}

/**
 * A picture of everything the user can box areas on in `element`, scrolled
 * into view or not. Colors are the document's own, also while the preview
 * inverts them. Undefined when it cannot be made: the comment then goes
 * without images.
 */
export async function capturePicture(
  element: Element,
): Promise<AreaPicture | undefined> {
  try {
    if (element instanceof HTMLImageElement) return await captureImage(element);
    if (element instanceof HTMLCanvasElement || drawnOnCanvas(element))
      return await captureCanvases(element);
    return await captureMarkup(element as HTMLElement | SVGElement);
  } catch (error) {
    console.error("Failed to capture the commented area.", error);
    return undefined;
  }
}

/**
 * Whether two pictures show the same page of one file version. Zooming draws
 * a page again at another size; at the same size anything different, such as
 * a layer turned off, makes it another picture.
 */
export async function samePicture(
  a: AreaPicture,
  b: AreaPicture,
): Promise<boolean> {
  if (a === b) return true;
  if (a.width !== b.width || a.height !== b.height)
    return Math.abs((a.width / a.height) * (b.height / b.width) - 1) < 0.01;
  if (a.blob.size !== b.blob.size) return false;
  const [first, second] = await Promise.all([
    a.blob.arrayBuffer(),
    b.blob.arrayBuffer(),
  ]);
  const other = new Uint8Array(second);
  return new Uint8Array(first).every((byte, index) => byte === other[index]);
}

export interface AreaImage {
  /** The part of the picture to show. */
  frame: AreaRect;
  /** Longest side of the image, in pixels. */
  side: number;
  /** The areas to outline, with a number when there are several. */
  marks: readonly { rect: AreaRect; number?: number }[];
}

interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function touch(a: PixelBox, b: PixelBox): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

/** Outlines areas, each with its number beside it. */
function outline(
  context: CanvasRenderingContext2D,
  marks: readonly { box: PixelBox; number?: number }[],
): void {
  const { width, height } = context.canvas;
  const line = Math.max(2, Math.round(Math.max(width, height) / 400));
  // Outside the area, so nothing in it is covered.
  const frame = (box: PixelBox, offset: number, color: string) => {
    context.strokeStyle = color;
    context.lineWidth = line;
    context.strokeRect(
      box.x - offset,
      box.y - offset,
      box.width + offset * 2,
      box.height + offset * 2,
    );
  };
  for (const { box } of marks) frame(box, line * 1.5, "#ffffff");
  for (const { box } of marks) frame(box, line * 0.5, MARK_COLOR);

  const size = Math.max(14, line * 7);
  context.font = `bold ${size}px sans-serif`;
  context.textBaseline = "middle";
  const taken = marks.map(({ box }) => box);
  for (const { box, number } of marks) {
    if (number === undefined) continue;
    const text = String(number);
    const label = {
      width: context.measureText(text).width + size * 0.6,
      height: size * 1.25,
    };
    const above = box.y - line - label.height;
    const below = box.y + box.height + line;
    const before = box.x - line - label.width;
    const after = box.x + box.width + line;
    const end = after - label.width;
    const places = [
      [box.x - line, above],
      [before, box.y - line],
      [end, above],
      [after, box.y - line],
      [box.x - line, below],
      [end, below],
    ]
      .map(([x, y]) => ({ x: x, y: y, ...label }))
      .filter(
        ({ x, y }) =>
          x >= 0 &&
          y >= 0 &&
          x + label.width <= width &&
          y + label.height <= height,
      );
    // Where it covers no area or other number, else in the area's corner.
    const place = places.find(
      (candidate) => !taken.some((other) => touch(candidate, other)),
    ) ?? { x: Math.max(0, box.x), y: Math.max(0, box.y), ...label };
    taken.push(place);
    context.fillStyle = MARK_COLOR;
    context.fillRect(place.x, place.y, place.width, place.height);
    context.fillStyle = "#ffffff";
    context.fillText(text, place.x + size * 0.3, place.y + place.height / 2);
  }
}

/** Draws images from a picture, which is decoded once for all of them. */
export async function renderAreaImages(
  picture: AreaPicture,
  images: readonly AreaImage[],
): Promise<Blob[]> {
  const bitmap = await createImageBitmap(picture.blob);
  try {
    return await Promise.all(
      images.map(({ frame, side, marks }) => {
        const source = {
          x: frame.x * bitmap.width,
          y: frame.y * bitmap.height,
          width: frame.width * bitmap.width,
          height: frame.height * bitmap.height,
        };
        const longest = Math.max(source.width, source.height);
        const scale = Math.min(
          side / longest,
          Math.max(1, Math.min(MAX_ENLARGE, MIN_CROP_SIDE / longest)),
        );
        const size = {
          width: Math.max(1, Math.round(source.width * scale)),
          height: Math.max(1, Math.round(source.height * scale)),
        };
        return encode(
          draw(size, (context) => {
            context.drawImage(
              bitmap,
              source.x,
              source.y,
              source.width,
              source.height,
              0,
              0,
              size.width,
              size.height,
            );
            outline(
              context,
              marks.map(({ rect, number }) => ({
                box: {
                  x: ((rect.x - frame.x) / frame.width) * size.width,
                  y: ((rect.y - frame.y) / frame.height) * size.height,
                  width: (rect.width / frame.width) * size.width,
                  height: (rect.height / frame.height) * size.height,
                },
                number,
              })),
            );
          }),
          "image/png",
        );
      }),
    );
  } finally {
    bitmap.close();
  }
}
