/**
 * Real-browser check of deleting a turn: the button asks without moving the
 * actions beside it or leaving the transcript, the turn fades out, and what
 * stays glides into its place without jumping.
 * Run with: node apps/desktop/scripts/verify-delete-turn.mjs [--shots <dir>]
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import vue from "@vitejs/plugin-vue";
import tailwind from "@tailwindcss/vite";
import { createServer } from "vite";

const shotsAt = process.argv.indexOf("--shots");
const shots = shotsAt < 0 ? undefined : process.argv[shotsAt + 1];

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

const LONG_QUESTION = "A question long enough to reach its widest. ".repeat(8);
const turn = (id, lines, question = `Question ${id}?`) => ({
  id,
  question,
  answer: `Answer to ${id}.\n\n`.repeat(lines),
});
const CASES = {
  "between two short turns": {
    turns: [turn("a", 1), turn("b", 2), turn("c", 1)],
    target: "b",
  },
  "the first turn": {
    turns: [turn("a", 2), turn("b", 1), turn("c", 1)],
    target: "a",
  },
  "the only turn": { turns: [turn("a", 2)], target: "a" },
  "a long reply": {
    turns: [turn("a", 2), turn("b", 40), turn("c", 3)],
    target: "b",
  },
  "the last turn of a long conversation": {
    turns: [turn("a", 20), turn("b", 20), turn("c", 4)],
    target: "c",
  },
  "near the end of a long conversation": {
    turns: [turn("a", 30), turn("b", 3), turn("c", 3)],
    target: "b",
  },
  "a wide message in a narrow window": {
    turns: [turn("a", 1), turn("b", 2, LONG_QUESTION), turn("c", 1)],
    target: "b",
    width: 420,
  },
};
/** Only the button's width depends on the language; German is the longest. */
const LOCALES = {
  "en-US": Object.keys(CASES),
  "de-DE": ["between two short turns", "a wide message in a narrow window"],
};

/** No painted frame may show a message far from where the last one had it. */
function jumps(samples, height) {
  const found = [];
  for (let index = 1; index < samples.length; index++) {
    const elapsed = Math.max(16, samples[index].at - samples[index - 1].at);
    for (const [id, now] of Object.entries(samples[index].rows)) {
      const was = samples[index - 1].rows[id];
      const end = samples.at(-1).rows[id];
      if (!was || !end) continue;
      const shown = (row) => row.bottom > 0 && row.top < height;
      if (!shown(was)) continue;
      const step = Math.abs(now.top - was.top);
      const way = Math.abs(end.top - was.top);
      const allowed = 3 + way * Math.min(0.75, elapsed / 50);
      if (step > allowed)
        found.push(
          `${id} moved ${step.toFixed(1)}px of ${way.toFixed(1)}px in ${elapsed.toFixed(0)}ms`,
        );
    }
  }
  return found;
}

const box = (locator) => locator.boundingBox();
let failed = 0;
try {
  await server.listen();
  for (const [locale, names] of Object.entries(LOCALES)) {
    const page = await browser.newPage({
      viewport: { width: 800, height: 720 },
    });
    page.on("pageerror", (error) => {
      failed += 1;
      console.log("page error:", error.message);
    });
    await page.goto(
      `${server.resolvedUrls.local[0]}delete.html?locale=${locale}`,
    );
    await page.waitForFunction(() => window.pineDeleteTurnTest, null, {
      timeout: 60_000,
    });
    for (const name of names) {
      const { turns, target, width = 760 } = CASES[name];
      const problems = [];
      await page.mouse.move(1, 1);
      await page.evaluate((value) => window.pineDeleteTurnTest.show(value), {
        turns,
        width,
      });
      const row = page.locator(`[data-message-id="${target}"]`);
      await row.scrollIntoViewIfNeeded();
      await row.locator('[data-slot="user-message-text"]').hover();
      await page.waitForTimeout(250);
      const button = row.locator('[data-slot="user-message-delete"]');
      const others = row.locator(
        '[data-slot="user-message-actions"] > button:not([data-slot="user-message-delete"])',
      );
      const resting = await box(button);
      const besideBefore = await box(others.first());
      if (resting.width !== 28 || resting.height !== 28)
        problems.push(`rests at ${resting.width}x${resting.height}`);
      if (resting.x > besideBefore.x) problems.push("is not leftmost");

      const pointer = [resting.x + 14, resting.y + 14];
      await page.mouse.click(...pointer);
      await page.waitForTimeout(450);
      const asking = await box(button);
      if (shots && width < 760)
        await page.screenshot({
          path: path.join(shots, `narrow-${locale}.png`),
        });
      if (asking.x < 0) problems.push(`asks at x ${asking.x.toFixed(1)}`);
      if (pointer[0] < asking.x || pointer[0] > asking.x + asking.width)
        problems.push("left the pointer when it asked");
      if (
        (await others.count()) > 0 &&
        Math.abs((await box(others.first())).x - besideBefore.x) > 0.5
      )
        problems.push("moved the action beside it");
      if ((await others.count()) === 0 && width >= 760)
        problems.push("hid the other actions with room to spare");

      await page.evaluate(() => window.pineDeleteTurnTest.record());
      await page.waitForTimeout(60);
      await page.mouse.click(...pointer);
      await page.waitForTimeout(1_100);
      const samples = await page.evaluate(() =>
        window.pineDeleteTurnTest.stop(),
      );
      const fades = samples.flatMap(({ rows }) => rows[target]?.opacity ?? []);
      if (!fades.some((opacity) => opacity > 0.05 && opacity < 0.95))
        problems.push("did not fade");
      const left = Object.keys(samples.at(-1).rows);
      const expected = turns
        .filter(({ id }) => id !== target)
        .flatMap(({ id }) => [id, `${id}-work`, `${id}-reply`]);
      if (left.join() !== expected.join())
        problems.push(`left ${left.join() || "nothing"}`);
      problems.push(...jumps(samples, 700));
      if (problems.length) failed += 1;
      console.log(problems.length ? "FAIL" : "ok  ", `${locale}: ${name}`);
      for (const problem of problems.slice(0, 4))
        console.log("      ", problem);
    }
    await page.close();
  }

  if (shots) {
    const turns = [
      {
        id: "a",
        question: "帮我看看导航栏为什么会闪一下",
        answer: "是图标加载晚了一帧，已经改成提前占位。",
      },
      {
        id: "b",
        question: "顺便把页脚的年份也改了",
        answer: "页脚的年份现在会自动取当前年份。",
      },
      { id: "c", question: "最后跑一遍测试", answer: "测试全部通过。" },
    ];
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({
        viewport: { width: 760, height: 700 },
        deviceScaleFactor: 2,
      });
      await page.goto(
        `${server.resolvedUrls.local[0]}delete.html?locale=zh-CN${theme === "dark" ? "&dark" : ""}`,
      );
      await page.waitForFunction(() => window.pineDeleteTurnTest);
      await page.evaluate((value) => window.pineDeleteTurnTest.show(value), {
        turns,
        width: 760,
      });
      const shoot = (name) =>
        page.screenshot({ path: path.join(shots, `${theme}-${name}.png`) });
      const row = page.locator('[data-message-id="b"]');
      await page.mouse.move(300, 300);
      await page.mouse.wheel(0, -2_000);
      await page.waitForTimeout(300);
      await row.locator('[data-slot="user-message-text"]').hover();
      await page.waitForTimeout(300);
      await shoot("1-hover");
      const button = row.locator('[data-slot="user-message-delete"]');
      const { x, y } = await box(button);
      await page.mouse.click(x + 14, y + 14);
      await page.waitForTimeout(500);
      await shoot("2-confirm");
      // Slow enough that a screenshot catches each step.
      const client = await page.context().newCDPSession(page);
      await client.send("Animation.enable");
      await client.send("Animation.setPlaybackRate", { playbackRate: 0.4 });
      await page.mouse.click(x + 14, y + 14);
      await page.waitForTimeout(150);
      await shoot("3-fading");
      await page.waitForTimeout(300);
      await shoot("4-moving");
      await client.send("Animation.setPlaybackRate", { playbackRate: 1 });
      await page.waitForTimeout(1_200);
      await shoot("5-done");
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(failed, 0, `${failed} scenario(s) failed`);
