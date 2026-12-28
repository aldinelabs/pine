import { runInThisContext } from "node:vm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PINE_LOGO_PATH } from "../../../components/pine/pineLogoPath";
import {
  blendStartupLogo,
  offsetStartupLogo,
  pageCall,
  startupLogoHtml,
} from "../startupLogoPage";
import {
  playStartupLogo,
  startupLogoArgs,
} from "../../../components/pine/pineLogoFlight";

/** Runs source the way `executeJavaScript` does, without this module. */
function runInPage(source: string): unknown {
  return runInThisContext(source);
}

function outline(): string {
  return document.querySelector("path")?.getAttribute("d") ?? "";
}

/** The highest point of each half: the top one's, then the bottom one's. */
function tips(): number[] {
  return (outline().match(/M[^M]*/g) ?? []).map((half) =>
    Math.min(...[...half.matchAll(/,(-?[\d.]+)/g)].map(([, y]) => Number(y))),
  );
}

let now = 0;
let frames: FrameRequestCallback[] = [];
function frameAt(time: number): void {
  now = time;
  for (const frame of frames.splice(0)) frame(time);
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) =>
    frames.push(frame),
  );
  vi.spyOn(Date, "now").mockImplementation(() => 1000 + now);
  document.body.innerHTML =
    /<body>(.*)<\/body>/s.exec(startupLogoHtml(false))?.[1] ?? "";
});
afterEach(() => vi.unstubAllGlobals());

it("flies the halves in from 20px away, 100ms apart, to the whole logo", async () => {
  const unitsPerPixel = 611.2 / 112;
  const first = runInPage(pageCall(playStartupLogo, startupLogoArgs()));
  frameAt(0);
  await expect(first).resolves.toBe(1000);
  expect(tips()).toHaveLength(1);
  expect(tips()[0]).toBeCloseTo(206.404 - 20 * unitsPerPixel, 1);

  frameAt(100);
  expect(tips()).toHaveLength(2);
  expect(tips()[1]).toBeCloseTo(315.69 + 20 * unitsPerPixel, 1);
  // easeOutExpo: half of the way in a tenth of the time.
  frameAt(180);
  expect(tips()[1]).toBeCloseTo(315.69 + 10 * unitsPerPixel, 1);

  frameAt(900);
  expect(frames).toEqual([]);
  const numbers = (path: string) =>
    (path.match(/-?[\d.]+/g) ?? []).map(Number).sort((a, b) => a - b);
  expect(numbers(outline())).toEqual(numbers(PINE_LOGO_PATH));
  expect(document.querySelector("path")?.getAttribute("fill-rule")).toBe(
    "evenodd",
  );
});

it("follows the appearance it is given, with an opposite glow", () => {
  expect(startupLogoHtml(false)).toContain("color:#1f1f1a");
  expect(startupLogoHtml(false)).toContain("rgba(255,255,255,.55)");
  expect(startupLogoHtml(true)).toContain("color:#f6f6f1");
  expect(startupLogoHtml(true)).toContain("rgba(0,0,0,.5)");
});

it("stands where the splash's logo does and takes its colour", () => {
  const logo = document.querySelector("svg");
  runInPage(pageCall(offsetStartupLogo, { x: 0.5, y: 0, inset: 64 }));
  expect(logo?.style.left).toBe("64.5px");
  expect(logo?.style.top).toBe("64px");
  runInPage(pageCall(blendStartupLogo, "rgb(1, 2, 3)"));
  expect(logo?.style.color).toBe("rgb(1, 2, 3)");
});
