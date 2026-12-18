/**
 * Real-browser check that the transcript keeps its place through a long turn,
 * also one that compacts its context halfway: following it never leaps back
 * up, a reader who scrolls back to the bottom stays there, and the render
 * window does not trim messages it then has to bring back.
 * Run with: node apps/desktop/scripts/verify-compaction-scroll.mjs [--frames]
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
for (const mode of ["standard", "verbose"])
  for (const before of [6, 130])
    for (const compact of [false, true])
      SCENARIOS.push({
        name: `${mode}, ${before} steps, ${compact ? "compacted" : "not compacted"}`,
        mode,
        before,
        compact,
        after: 6,
        scrollBack: true,
      });
// The window grows past its limit while the turn runs and the view follows.
for (const mode of ["standard", "verbose"])
  SCENARIOS.push({
    name: `${mode}, trimmed while following`,
    mode,
    before: 110,
    compact: true,
    after: 20,
  });

let failed = 0;
try {
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 800, height: 720 } });
  page.on("pageerror", (error) => console.log("page error:", error.message));
  await page.goto(`${server.resolvedUrls.local[0]}compaction.html`);
  await page.waitForFunction(() => window.pineCompactionScrollTest, null, {
    timeout: 60_000,
  });
  for (const { name, ...options } of SCENARIOS) {
    const samples = await page.evaluate(
      (value) => window.pineCompactionScrollTest.run(value),
      options,
    );
    const found = [];
    for (let index = 1; index < samples.length; index++) {
      const { phase, shown, rows } = samples[index];
      const before = samples[index - 1];
      // Earlier messages come back only for a reader who scrolls up to them;
      // otherwise the window trimmed what it could not spare.
      if (phase !== "scroll up" && rows > before.rows + 1)
        found.push(
          `${phase}: ${rows - before.rows} trimmed messages came back`,
        );
      // The same messages, a frame apart: following glides, it never leaps.
      const moves = Object.keys(shown)
        .filter((id) => id in before.shown)
        .map((id) => shown[id] - before.shown[id])
        .sort((a, b) => a - b);
      const move = moves[Math.floor(moves.length / 2)] ?? 0;
      // Scrolling by hand moves the view only the way the reader scrolls.
      if (
        phase === "scroll down"
          ? move > 2
          : phase === "scroll up"
            ? move < -2
            : false
      )
        found.push(`${phase}: the view moved back ${move.toFixed(0)}px`);
      // While following, the view never leaps back up the transcript. (A
      // trim can land one new row at once, in the direction of the follow.)
      else if (!phase.startsWith("scroll") && move > 80)
        found.push(`${phase}: the view leapt ${move.toFixed(0)}px`);
    }
    // A reader who scrolls back to the bottom stays there.
    const last = samples.at(-1);
    if (last.end - last.top > 2)
      found.push(`ended ${(last.end - last.top).toFixed(0)}px above the end`);
    if (found.length) failed += 1;
    console.log(found.length ? "FAIL" : "ok  ", name);
    for (const problem of found.slice(0, 8)) console.log("      ", problem);
    if (printFrames)
      for (const s of samples)
        console.log(
          "   ",
          s.phase,
          Math.round(s.at),
          s.top.toFixed(0),
          s.end.toFixed(0),
          s.rows,
          s.first,
        );
  }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(failed, 0, `${failed} scenario(s) lost the live end`);
