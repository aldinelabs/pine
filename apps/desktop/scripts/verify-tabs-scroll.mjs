/**
 * Real-browser check that choosing a tab in a reply leaves the tabs where they
 * are on screen, whether the new panel is longer or shorter.
 * Run with: node apps/desktop/scripts/verify-tabs-scroll.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import vue from "@vitejs/plugin-vue";
import tailwind from "@tailwindcss/vite";
import { createServer } from "vite";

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

const items = (count) =>
  Array.from({ length: count }, (_, i) => `Text("Line ${i + 1}")`).join(", ");
const BLOCK = `\`\`\`openui
root = Stack([intro, tabs])
intro = Text("Above the tabs")
tabs = Tabs([Tab("Medium", [${items(12)}]), Tab("Short", [Text("Only one")]), Tab("Long", [${items(60)}])])
\`\`\``;
const filler = (lines) => "A line of the answer.\n\n".repeat(lines);
/** Where the reader is: `up` from the end, or the tabs this far from the top. */
const CASES = {
  "at the end": { before: 30, after: 0, up: 0 },
  "a little above the end": { before: 30, after: 0, up: 120 },
  "in the middle": { before: 30, after: 30, top: 300 },
  "a short conversation": { before: 0, after: 0 },
};
const ORDER = ["Long", "Short", "Medium", "Short", "Long", "Medium"];

let failed = 0;
try {
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 800, height: 720 } });
  page.on("pageerror", (error) => {
    failed += 1;
    console.log("page error:", error.message);
  });
  await page.goto(`${server.resolvedUrls.local[0]}delete.html?locale=en-US`);
  await page.waitForFunction(() => window.pineDeleteTurnTest, null, {
    timeout: 60_000,
  });
  for (const [name, { before, after, up, top }] of Object.entries(CASES)) {
    await page.evaluate((value) => window.pineDeleteTurnTest.show(value), {
      turns: [
        {
          id: "a",
          question: "Question?",
          answer: `${filler(before)}\n\n${BLOCK}\n\n${filler(after)}`,
        },
      ],
      width: 760,
    });
    const list = page.locator('[data-iui="tabs"] [role="tablist"]');
    await list.waitFor();
    await page.mouse.move(300, 300);
    if (up !== undefined) {
      await page.mouse.wheel(0, 9_999);
      await page.waitForTimeout(400);
      if (up) await page.mouse.wheel(0, -up);
    }
    if (top !== undefined)
      await page.mouse.wheel(0, (await list.boundingBox()).y - top);
    await page.waitForTimeout(400);
    const { y } = await list.boundingBox();
    const problems = [];
    if (y < 0 || y > 680) problems.push(`the tabs are out of view at ${y}`);
    for (const label of ORDER) {
      await page.evaluate(() => {
        const tabs = document.querySelector('[data-iui="tabs"]');
        window.tops = [];
        const until = performance.now() + 450;
        requestAnimationFrame(function frame() {
          // Made now, it reports last, right before this frame is painted.
          const observer = new ResizeObserver(() => {
            observer.disconnect();
            window.tops.push(tabs.getBoundingClientRect().top);
          });
          observer.observe(document.body);
          if (performance.now() < until) requestAnimationFrame(frame);
        });
      });
      const at = await list.getByRole("tab", { name: label }).boundingBox();
      await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
      await page.waitForTimeout(500);
      const selected = await list
        .getByRole("tab", { name: label })
        .getAttribute("aria-selected");
      if (selected !== "true") problems.push(`${label} was not chosen`);
      const off = await page.evaluate(
        (top) => Math.max(...window.tops.map((now) => Math.abs(now - top))),
        y,
      );
      if (off > 1) {
        const state = await page.evaluate(() => {
          const view = document.querySelector(
            '[data-slot="message-scroller-viewport"]',
          );
          const spacer = view.querySelector(
            "[data-message-scroller-spacer]",
          ).offsetHeight;
          return `${view.scrollTop} of ${view.scrollHeight - view.clientHeight}, spacer ${spacer}`;
        });
        problems.push(
          `${label} moved the tabs by ${off.toFixed(0)}px (${state})`,
        );
        break;
      }
    }
    if (problems.length) failed += 1;
    console.log(problems.length ? "FAIL" : "ok  ", name);
    for (const problem of problems) console.log("      ", problem);
  }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(failed, 0, `${failed} scenario(s) failed`);
