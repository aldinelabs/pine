/**
 * Real-browser check that dragging a project's title in the sidebar follows
 * the pointer, that the projects around it glide rather than jump, and that
 * the drag itself does no layout: only the drop does.
 * Run with: node apps/desktop/scripts/verify-project-drag.mjs
 *   [--shots <directory>] to also save every frame of a drag, named by its
 *   time in milliseconds.
 */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import vue from "@vitejs/plugin-vue";
import tailwind from "@tailwindcss/vite";
import { createServer } from "vite";

const shotsAt = process.argv.indexOf("--shots");
const shots = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : undefined;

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
  root: path.join(desktop, "src/components/project/__tests__/browser"),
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

const RECENT =
  "amber birch cedar dune ember fjord grove harbor iris juniper".split(" ");
const moved = (id, to) => {
  const ids = RECENT.filter((other) => other !== id);
  ids.splice(to, 0, id);
  return ids;
};
const test = (page, name, ...args) =>
  page.evaluate(
    ([method, values]) => window.pineProjectDragTest[method](...values),
    [name, args],
  );
const pause = (page, ms) => page.waitForTimeout(ms);

async function open(query = "", options = {}) {
  const context = await browser.newContext({
    viewport: { width: 420, height: 900 },
    deviceScaleFactor: 2,
    ...options,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    failures.push(`page error: ${error.message}`);
  });
  await page.goto(`${server.resolvedUrls.local[0]}${query}`);
  await page.waitForSelector("[data-project-toggle=juniper]", {
    timeout: 60_000,
  });
  await page.evaluate(() => document.fonts.ready);
  await pause(page, 800);
  return { page, close: () => context.close() };
}

async function title(page, id) {
  const box = await page.locator(`[data-project-toggle=${id}]`).boundingBox();
  return { x: box.x + 60, y: box.y + box.height / 2 };
}

/** Moves the pointer in steps of one frame or so, like a hand does. */
async function travel(page, from, to, steps = 24) {
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(from.x, from.y + ((to - from.y) * step) / steps);
    await pause(page, 12);
  }
}

/** No project may cover most of its way in one frame, except the dragged. */
function jumps(samples, except) {
  const found = [];
  for (const { id } of samples[0].items) {
    if (id === except) continue;
    const tops = samples.map((sample) => ({
      at: sample.at,
      top:
        sample.items.find((item) => item.id === id).top +
        // Edge scrolling moves everything at its own pace.
        sample.scroll,
    }));
    for (let index = 1; index < tops.length; index++) {
      const step = Math.abs(tops[index].top - tops[index - 1].top);
      const elapsed = Math.max(16, tops[index].at - tops[index - 1].at);
      const way = Math.max(
        ...tops
          .slice(index)
          .map(({ top }) => Math.abs(top - tops[index - 1].top)),
      );
      if (step > 3 + way * Math.min(0.8, elapsed / 45))
        found.push(
          `${id} moved ${step.toFixed(1)} of ${way.toFixed(1)}px in ${elapsed.toFixed(0)}ms`,
        );
    }
  }
  return found;
}

const failures = [];
const running = [];
/** Scenarios share nothing, so a few run at a time, each in its own page. */
const MAX_RUNNING = 3;
async function scenario(name, run) {
  while (running.length >= MAX_RUNNING) await Promise.race(running);
  const check = (async () => {
    const found = [];
    try {
      await run();
    } catch (error) {
      found.push(error.message);
    }
    console.log(found.length ? "FAIL" : "ok  ", name);
    for (const failure of found) console.log("      ", failure);
    failures.push(...found);
  })().finally(() => running.splice(running.indexOf(check), 1));
  running.push(check);
}

async function settled(page, order, override = order) {
  await pause(page, 700);
  assert.deepEqual(await test(page, "order"), order);
  assert.deepEqual(await test(page, "override"), override);
  assert.deepEqual(await test(page, "leftovers"), []);
}

try {
  await server.listen();

  await scenario("drag down past several projects", async () => {
    const { page, close } = await open();
    const from = await title(page, "amber");
    const target = await title(page, "ember");
    await test(page, "record");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, target.y);
    const held = await page
      .locator("[data-project-toggle=amber]")
      .boundingBox();
    assert.ok(
      Math.abs(held.y + held.height / 2 - target.y) < 6,
      "the title left the pointer",
    );
    await pause(page, 600);
    await page.mouse.up();
    await pause(page, 600);
    const samples = await test(page, "stop");
    assert.deepEqual(jumps(samples, "amber"), []);
    const order = await test(page, "order");
    assert.notDeepEqual(order, RECENT);
    await settled(page, order);
    assert.equal(
      await page
        .locator("[data-project-toggle=amber]")
        .getAttribute("aria-expanded"),
      "true",
      "the drop also clicked the title",
    );
    await close();
  });

  await scenario("drag up, drop before the pointer rests", async () => {
    const { page, close } = await open();
    const from = await title(page, "ember");
    const to = await title(page, "amber");
    await test(page, "record");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, to.y - 20, 8);
    await page.mouse.up();
    await pause(page, 700);
    assert.deepEqual(jumps(await test(page, "stop"), "ember"), []);
    await settled(page, moved("ember", 0));
    await close();
  });

  await scenario("a project moved after collapsing stays put", async () => {
    // Collapsing arms the CSS expand animation, which moving a project in
    // the document would start over.
    const { page, close } = await open();
    const toggle = page.locator("[data-project-toggle=birch]");
    await toggle.click();
    await pause(page, 600);
    await toggle.click();
    await pause(page, 700);
    const from = await title(page, "birch");
    const to = await title(page, "amber");
    await test(page, "record");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, to.y - 10, 12);
    await pause(page, 550);
    await page.mouse.up();
    await pause(page, 600);
    const samples = await test(page, "stop");
    assert.deepEqual(jumps(samples, "birch"), []);
    const heights = new Set(
      samples.map(({ items }) =>
        Math.round(items.find(({ id }) => id === "birch").height),
      ),
    );
    assert.equal(heights.size, 1, "the project expanded again");
    await settled(page, moved("birch", 0));
    await close();
  });

  await scenario("Escape and dropping in place keep the order", async () => {
    const { page, close } = await open();
    const from = await title(page, "birch");
    const to = await title(page, "dune");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, to.y);
    await page.keyboard.press("Escape");
    await pause(page, 100);
    await page.mouse.up();
    await settled(page, RECENT, null);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, from.y + 60);
    await travel(page, { x: from.x, y: from.y + 60 }, from.y);
    await page.mouse.up();
    await settled(page, RECENT, null);
    assert.equal(
      await page
        .locator("[data-project-toggle=birch]")
        .getAttribute("aria-expanded"),
      "true",
    );
    // A press that goes nowhere is still a click.
    await page.mouse.click(from.x, from.y);
    await pause(page, 100);
    assert.equal(
      await page
        .locator("[data-project-toggle=birch]")
        .getAttribute("aria-expanded"),
      "false",
    );
    await close();
  });

  await scenario("the list scrolls at its edge", async () => {
    const { page, close } = await open();
    const from = await title(page, "birch");
    await test(page, "record");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, 890);
    await pause(page, 2500);
    await page.mouse.up();
    await pause(page, 600);
    const samples = await test(page, "stop");
    assert.ok(samples.at(-1).scroll > 100, "it did not scroll");
    assert.deepEqual(jumps(samples, "birch"), []);
    await settled(page, moved("birch", 9));
    await close();
  });

  await scenario("grab again while the last drop settles", async () => {
    const { page, close } = await open();
    const from = await title(page, "cedar");
    await test(page, "record");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, from.y + 120, 10);
    await page.mouse.up();
    await pause(page, 40);
    const now = await title(page, "cedar");
    await page.mouse.move(now.x, now.y);
    await page.mouse.down();
    await travel(page, now, from.y, 10);
    await page.mouse.up();
    await pause(page, 600);
    assert.deepEqual(jumps(await test(page, "stop"), "cedar"), []);
    await settled(page, RECENT, null);
    await close();
  });

  await scenario("projects changing meanwhile keep the order", async () => {
    const { page, close } = await open();
    const from = await title(page, "cedar");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, from.y + 20, 5);
    await test(page, "addSession", "amber");
    await pause(page, 1200);
    assert.deepEqual(await test(page, "order"), ["new", ...RECENT]);
    const order = moved("cedar", 0);
    await travel(page, { x: from.x, y: from.y + 20 }, 0, 12);
    await page.mouse.up();
    await settled(page, ["cedar", "new", ...order.slice(1)]);
    await close();
  });

  await scenario("keyboard, then sorting by most recent", async () => {
    const { page, close } = await open();
    await page.locator("[data-project-toggle=birch]").focus();
    await page.keyboard.press("Alt+ArrowUp");
    await settled(page, moved("birch", 0));
    await page.keyboard.press("Alt+ArrowDown");
    await page.keyboard.press("Alt+ArrowDown");
    await settled(page, moved("birch", 2));
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.projectToggle),
      "birch",
    );
    await page
      .locator("[data-project-toggle=birch]")
      .click({ button: "right" });
    await pause(page, 300);
    await test(page, "record");
    await page.locator("[data-project-action=sort-recent]").click();
    await pause(page, 700);
    assert.deepEqual(jumps(await test(page, "stop")), []);
    await settled(page, RECENT, null);
    await close();
  });

  await scenario("reduced motion", async () => {
    const { page, close } = await open("", { reducedMotion: "reduce" });
    const from = await title(page, "ember");
    const to = await title(page, "amber");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await travel(page, from, to.y - 20, 8);
    await page.mouse.up();
    await settled(page, moved("ember", 0));
    await close();
  });

  // Timings are only worth reading with nothing else going on.
  await Promise.all(running);
  await scenario("no layout while dragging", async () => {
    const { page, close } = await open();
    const client = await page.context().newCDPSession(page);
    await client.send("Performance.enable");
    const metrics = async () =>
      Object.fromEntries(
        (await client.send("Performance.getMetrics")).metrics.map(
          ({ name, value }) => [name, value],
        ),
      );
    const spent = (from, to) =>
      Object.fromEntries(
        [
          "LayoutCount",
          "RecalcStyleCount",
          "LayoutDuration",
          "RecalcStyleDuration",
          "ScriptDuration",
          "TaskDuration",
        ].map((name) => [
          name,
          name.endsWith("Duration")
            ? `${((to[name] - from[name]) * 1000).toFixed(1)}ms`
            : to[name] - from[name],
        ]),
      );
    const from = await title(page, "amber");
    const target = await title(page, "grove");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await pause(page, 100);
    const start = await metrics();
    await page.mouse.move(from.x, from.y + 6);
    await pause(page, 100);
    const lifted = await metrics();
    await travel(page, { x: from.x, y: from.y + 6 }, target.y, 60);
    await travel(page, { x: from.x, y: target.y }, from.y + 100, 60);
    await pause(page, 600);
    const held = await metrics();
    await page.mouse.up();
    await pause(page, 700);
    const dropped = await metrics();
    console.log("       lift", JSON.stringify(spent(start, lifted)));
    console.log("       drag, 120 moves", JSON.stringify(spent(lifted, held)));
    console.log("       drop", JSON.stringify(spent(held, dropped)));
    assert.equal(held.LayoutCount - lifted.LayoutCount, 0, "drag laid out");
    // The new order, and the small ones of titles gaining or losing hover.
    assert.ok(
      dropped.LayoutCount - held.LayoutCount <= 8,
      "the drop laid out again and again",
    );
    await close();
  });

  await Promise.all(running);
  if (shots) {
    for (const theme of ["light", "dark"]) {
      const directory = path.join(shots, theme);
      await mkdir(directory, { recursive: true });
      const { page, close } = await open(theme === "dark" ? "?dark" : "");
      const client = await page.context().newCDPSession(page);
      const writes = [];
      let start;
      client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
        start ??= metadata.timestamp;
        const at = Math.round((metadata.timestamp - start) * 1000);
        const name = `${String(at).padStart(5, "0")}.jpg`;
        writes.push(
          writeFile(path.join(directory, name), Buffer.from(data, "base64")),
          client.send("Page.screencastFrameAck", { sessionId }),
        );
      });
      const from = await title(page, "amber");
      const to = await title(page, "dune");
      await page.mouse.move(from.x, from.y);
      await client.send("Page.startScreencast", {
        format: "jpeg",
        quality: 92,
      });
      await pause(page, 300);
      await page.mouse.down();
      await travel(page, from, to.y, 70);
      await pause(page, 500);
      await page.mouse.up();
      await pause(page, 900);
      await client.send("Page.stopScreencast");
      await Promise.all(writes);
      await close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(failures.length, 0, `${failures.length} problem(s)`);
