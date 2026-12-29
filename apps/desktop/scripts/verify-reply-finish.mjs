/**
 * Real-browser check that the transcript stays at the live end when a reply
 * finishes: in the standard transcript the answer then moves from the work
 * block's second line to a row of its own.
 * Also checks that a work block taking in text already shown unfolds its
 * first line above it over several frames.
 * And that a shorter text taking the place of a longer one glides the
 * transcript to its new end instead of jumping there.
 * Run with: node apps/desktop/scripts/verify-reply-finish.mjs [--frames]
 *   [--only finish|replaced] (one half, so both can run side by side)
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import vue from "@vitejs/plugin-vue";
import tailwind from "@tailwindcss/vite";
import { createServer } from "vite";

const printFrames = process.argv.includes("--frames");
const only = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PINE_PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  });
} catch (error) {
  const reason = String(error?.message ?? error).split("\n")[0];
  console.log(`skipped: no Chromium available (${reason})`);
  process.exit(0);
}

const desktop = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const workspace = path.resolve(desktop, "../..");
const require = createRequire(path.join(workspace, "package.json"));
const compiler = require("vue/compiler-sfc");
compiler.registerTS(() => require("typescript"));
const server = await createServer({
  configFile: false,
  root: path.join(
    desktop,
    "src/components/ui/message-scroller/__tests__/browser",
  ),
  plugins: [vue({ compiler }), tailwind()],
  resolve: { alias: { "@": path.join(desktop, "src") } },
  logLevel: "error",
  server: {
    host: "127.0.0.1",
    port: 0,
    fs: { allow: [workspace] },
    forwardConsole: false,
    watch: null,
  },
});

const SCENARIOS = [];
for (const standard of [true, false])
  for (const paragraphs of [1, 3, 12])
    for (const sameMessage of [false, true])
      for (const follow of [false, true])
        SCENARIOS.push({
          standard,
          paragraphs,
          sameMessage,
          follow,
          code: true,
        });
// Text first, then a tool call: the text moves into a work block.
for (const paragraphs of [1, 12])
  for (const follow of [false, true])
    SCENARIOS.push({ standard: true, paragraphs, follow, toolAfter: true });
// The next text is much shorter than the one it replaces, or about as long.
const REPLACED = [];
for (const [paragraphs, nextParagraphs] of [
  [6, 1],
  [3, 1],
  [2, 4],
])
  for (const follow of [false, true])
    REPLACED.push({
      standard: true,
      paragraphs,
      nextParagraphs,
      follow,
      toolAfter: true,
    });

/** The first line grows over several frames and never shrinks. */
function unfolds(heights) {
  const full = heights.at(-1);
  const growing = heights.filter((height) => height < full - 0.5);
  return (
    full > 0 &&
    growing.length >= 5 &&
    heights.every(
      (height, index) => index === 0 || height >= heights[index - 1],
    )
  );
}

let failed = 0;
try {
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 900, height: 720 } });
  page.on("pageerror", (error) => console.log("page error:", error.message));
  await page.goto(`${server.resolvedUrls.local[0]}finish.html`);
  await page.waitForFunction(() => window.pineReplyFinishTest, null, {
    timeout: 60_000,
  });
  for (const options of only === "replaced" ? [] : SCENARIOS) {
    const samples = await page.evaluate(
      (value) => window.pineReplyFinishTest.run(value),
      options,
    );
    const before = samples.filter(({ phase }) => phase === "writing").at(-1);
    const after = samples.filter(({ phase }) => phase !== "writing");
    const highest = Math.min(...after.map(({ top }) => top));
    const last = after.at(-1);
    const jumped = before.top - highest;
    const resized = Math.max(
      ...after.map(({ height }) => Math.abs(height - before.height)),
    );
    const ok =
      jumped <= 48 &&
      resized <= 48 &&
      (!options.toolAfter || unfolds(after.map(({ header }) => header))) &&
      (!before.following || (last.following && last.distanceToEnd <= 1));
    if (!ok) failed += 1;
    console.log(
      ok ? "ok  " : "FAIL",
      JSON.stringify(options),
      JSON.stringify({ jumped, resized, last }),
    );
    if (printFrames)
      for (const s of after.slice(0, 40))
        console.log(
          "   ",
          s.phase,
          Math.round(s.at - after[0].at),
          s.top,
          s.height,
          s.following,
          s.header,
        );
  }
  for (const options of only === "finish" ? [] : REPLACED) {
    const samples = await page.evaluate(
      (value) => window.pineReplyFinishTest.run(value),
      options,
    );
    const during = samples.filter(({ phase }) => phase === "replaced");
    const steps = during
      .slice(1)
      .map(({ top }, index) => Math.abs(top - during[index].top));
    const travelled = steps.reduce((sum, step) => sum + step, 0);
    const largest = Math.max(...steps);
    const last = during.at(-1);
    const ok =
      (travelled < 48 || largest <= travelled * 0.4) &&
      (!last.following || last.distanceToEnd <= 1);
    if (!ok) failed += 1;
    console.log(
      ok ? "ok  " : "FAIL",
      JSON.stringify(options),
      JSON.stringify({ travelled, largest, last }),
    );
    if (printFrames)
      for (const s of during.slice(0, 80))
        console.log("   ", Math.round(s.at - during[0].at), s.top, s.height);
  }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(failed, 0, `${failed} scenario(s) lost the live end`);
