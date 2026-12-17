/**
 * Real-browser check that staged steering messages glide when one is added,
 * withdrawn or delivered: no message that stays jumps, none is cut off on the
 * way, and each lands where it belongs.
 * Run with: node apps/desktop/scripts/verify-steering-flip.mjs [--frames]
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

const MULTILINE = "Delta line one\nline two\nline three\nline four";
const send = (text, wait = 900) => ({ type: "send", text, wait });
const withdraw = (text, wait = 900) => ({ type: "withdraw", text, wait });
const deliver = (text, wait = 900) => ({ type: "deliver", text, wait });
const ACTIONS = {
  "send onto one": { staged: ["Alpha"], actions: [send("Beta")] },
  "send several lines": { staged: ["Alpha"], actions: [send(MULTILINE)] },
  "send twice quickly": {
    staged: ["Alpha"],
    actions: [send("Beta", 60), send("Gamma")],
  },
  "send past the list's height": {
    staged: ["Alpha", "Beta", "Gamma"],
    actions: [send("Delta")],
  },
  "withdraw the first": {
    staged: ["Alpha", "Beta"],
    actions: [withdraw("Alpha")],
  },
  "withdraw the last": {
    staged: ["Alpha", "Beta"],
    actions: [withdraw("Beta")],
  },
  "withdraw the middle": {
    staged: ["Alpha", "Beta", "Gamma"],
    actions: [withdraw("Beta")],
  },
  "withdraw several lines": {
    staged: ["Alpha", MULTILINE, "Beta"],
    actions: [withdraw("Delta")],
  },
  "withdraw from an overflowing list": {
    staged: ["Alpha", "Beta", "Gamma", "Delta"],
    actions: [withdraw("Beta")],
  },
  "withdraw mid-glide": {
    staged: ["Alpha", "Beta"],
    actions: [send("Gamma", 120), withdraw("Beta")],
  },
  "deliver the first": {
    staged: ["Alpha", "Beta"],
    actions: [deliver("Alpha")],
  },
};
const VIEWS = {
  following: { reply: "long" },
  "held by the top": { reply: "short" },
  "scrolled up": { reply: "long", scrolledUp: true },
};

/**
 * The share of its way a glide covers in one frame: about a fifth at 60 Hz.
 * Headless frames can run long, so it grows with the time that passed. The
 * frame a change is first painted in starts the glide, so a message that
 * goes the whole way at once is always over it.
 */
function allowedStep(way, elapsed) {
  return 3 + way * Math.min(0.75, Math.max(16, elapsed) / 50);
}

function problems(samples) {
  const found = [];
  for (let index = 1; index < samples.length; index++) {
    const before = samples[index - 1];
    const now = samples[index];
    // Typing a new line moves everything with the composer, at once.
    if (now.phase === "before") continue;
    for (const row of now.rows) {
      const was = before.rows.find(({ text }) => text === row.text);
      const step = row.top - (was?.top ?? row.top);
      // Its way: the furthest it still gets until the next action.
      const way = Math.max(
        ...samples
          .slice(index)
          .filter(({ phase }) => phase === now.phase)
          .flatMap(({ rows }) => rows.filter(({ text }) => text === row.text))
          .map(({ top }) => Math.abs(top - (was?.top ?? row.top))),
      );
      // A glide the next action cut short was still slowing down evenly.
      const earlier = samples[index - 2]?.rows.find(
        ({ text }) => text === row.text,
      );
      const lastStep = was && earlier ? was.top - earlier.top : 0;
      const slowing =
        step * lastStep > 0 && Math.abs(step) <= Math.abs(lastStep);
      if (!slowing && Math.abs(step) > allowedStep(way, now.at - before.at))
        found.push(
          `${now.phase} "${row.text.slice(0, 8)}" moved ${step.toFixed(1)}px in ${(now.at - before.at).toFixed(0)}ms (${way.toFixed(1)}px to go)`,
        );
      if (was && was.opacity > row.opacity + 0.05)
        found.push(`${now.phase} "${row.text.slice(0, 8)}" faded back out`);
    }
  }
  return found;
}

let failed = 0;
try {
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 800, height: 720 } });
  page.on("pageerror", (error) => console.log("page error:", error.message));
  await page.goto(`${server.resolvedUrls.local[0]}steering.html`);
  await page.waitForFunction(() => window.pineSteeringFlipTest, null, {
    timeout: 60_000,
  });
  for (const [view, viewOptions] of Object.entries(VIEWS))
    for (const [name, action] of Object.entries(ACTIONS)) {
      const samples = await page.evaluate(
        (value) => window.pineSteeringFlipTest.run(value),
        { ...viewOptions, ...action },
      );
      const found = problems(samples);
      if (found.length) failed += 1;
      console.log(found.length ? "FAIL" : "ok  ", `${view}: ${name}`);
      for (const problem of found.slice(0, 4)) console.log("      ", problem);
      if (printFrames)
        for (const s of samples)
          console.log(
            "   ",
            s.phase,
            Math.round(s.at - samples[0].at),
            `composer ${s.composer.toFixed(1)} reply ${s.reply.toFixed(1)} scroll ${s.listScroll}`,
            s.rows
              .map(
                (r) =>
                  `${r.text.slice(0, 5)} ${r.top.toFixed(1)} o${r.opacity.toFixed(2)} c${r.clipped.toFixed(0)}`,
              )
              .join(" | "),
          );
    }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(failed, 0, `${failed} scenario(s) jumped`);
