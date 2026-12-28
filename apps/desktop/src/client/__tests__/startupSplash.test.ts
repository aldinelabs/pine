import { beforeEach, expect, it } from "vitest";
import { markStartupSplash } from "../startupSplash";

beforeEach(() => {
  delete document.documentElement.dataset.startup;
});

it("holds the splash's breathing until the window is in", async () => {
  let arrive!: () => void;
  const windowIn = new Promise<void>((resolve) => (arrive = resolve));
  markStartupSplash(document, windowIn);
  expect(document.documentElement.dataset.startup).toBe("waiting");
  arrive();
  await windowIn;
  await Promise.resolve();
  expect(document.documentElement.dataset.startup).toBe("in");
});

it("marks a page that has no root element yet", async () => {
  const page = document.implementation.createHTMLDocument();
  page.documentElement.remove();
  markStartupSplash(page, new Promise(() => undefined));
  const root = page.createElement("html");
  page.append(root);
  await new Promise((resolve) => setTimeout(resolve));
  expect(root.dataset.startup).toBe("waiting");
});

it("lets the splash breathe when the answer never comes through", async () => {
  markStartupSplash(document, Promise.reject(new Error("gone")));
  await new Promise((resolve) => setTimeout(resolve));
  expect(document.documentElement.dataset.startup).toBe("in");
});
