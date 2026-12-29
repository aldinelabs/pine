import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compileTypst, typstErrorMessages } from "@/lib/typst";
import TypstPreviewRenderer from "../TypstPreviewRenderer.vue";
import { mountRenderer, stubObjectUrls } from "./visualRendererHarness";

vi.mock("@/lib/typst", () => ({
  compileTypst: vi.fn(() => Promise.resolve("<svg />")),
  splitTypstPages: vi.fn(() => [
    { width: 595, height: 842, svg: "<svg />" },
    { width: 842, height: 595, svg: "<svg />" },
  ]),
  typstErrorMessages: vi.fn(() => []),
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("TypstPreviewRenderer", () => {
  it("offers each compiled page as an area target", async () => {
    stubObjectUrls();
    const { wrapper, renderer, handle } = mountRenderer(
      TypstPreviewRenderer,
      "/p/doc.typ",
    );
    await flushPromises();
    expect(renderer.emitted("capabilitiesChange")?.[0]?.[0]).toMatchObject({
      annotateRegions: false,
    });
    expect(renderer.emitted("capabilitiesChange")?.at(-1)?.[0]).toMatchObject({
      zoom: true,
      invert: true,
      annotateRegions: true,
    });
    // Pages are images without selectable text: areas only.
    expect(
      renderer.emitted("capabilitiesChange")?.at(-1)?.[0],
    ).not.toHaveProperty("annotate");

    const pages = wrapper.findAll("[data-typst-page]");
    expect(handle().annotationTargets()).toEqual([
      {
        element: pages[0].element,
        segment: "page:1",
        place: { kind: "page", number: 1 },
        size: { width: 595, height: 842, unit: "pt" },
      },
      {
        element: pages[1].element,
        segment: "page:2",
        place: { kind: "page", number: 2 },
        size: { width: 842, height: 595, unit: "pt" },
      },
    ]);
  });

  it("scrolls to a comment's page", async () => {
    stubObjectUrls();
    const { wrapper, handle } = mountRenderer(
      TypstPreviewRenderer,
      "/p/doc.typ",
    );
    await flushPromises();
    const second = wrapper.findAll("[data-typst-page]")[1].element;
    const scrolled = vi.fn();
    second.scrollIntoView = scrolled;
    await handle().revealAnnotation({ place: { kind: "page", number: 2 } });
    expect(scrolled).toHaveBeenCalledOnce();
    await handle().revealAnnotation({ segment: "page:9" });
    expect(scrolled).toHaveBeenCalledOnce();
  });

  it("replaces the spinner with the reason when compiling fails", async () => {
    stubObjectUrls();
    vi.mocked(compileTypst).mockRejectedValueOnce(new Error("no compiler"));
    vi.mocked(typstErrorMessages).mockReturnValueOnce(["no compiler"]);
    const { wrapper } = mountRenderer(TypstPreviewRenderer, "/p/doc.typ");
    expect(wrapper.find("[role=status]").exists()).toBe(true);
    await flushPromises();
    expect(wrapper.find("[role=status]").exists()).toBe(false);
    expect(wrapper.text()).toContain("no compiler");
  });
});
