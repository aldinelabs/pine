import {
  DOMWrapper,
  type VueWrapper,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { useArtifactVersionStore } from "@/stores/artifactVersions";
import { useContentTabsStore } from "@/stores/contentTabs";
import {
  annotationFileKey,
  usePreviewAnnotationsStore,
} from "@/stores/previewAnnotations";
import { useAppearanceStore } from "@/stores/appearance";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { codeToHtml } from "@/lib/codeHighlight";
import { Slider } from "@/components/ui/slider";
import type { ProjectFilePreview as Preview } from "@/shared/projectFiles";
import { FILE_COMMENTS_PANEL, FILE_DETAILS_PANEL } from "@/shared/workbench";
import { useWorkbenchStore } from "@/stores/workbench";
import ProjectPreviewAnnotationMenu from "../ProjectPreviewAnnotationMenu.vue";
import ProjectPreviewAnnotationPanel from "../ProjectPreviewAnnotationPanel.vue";
import ProjectFilePreview from "../ProjectFilePreview.vue";
import FileViewerPreviewRenderer from "../file-preview/FileViewerPreviewRenderer.vue";
import TextPreviewRenderer from "../file-preview/TextPreviewRenderer.vue";
import { showProject } from "@/stores/__tests__/showProject";

vi.mock("@/lib/codeHighlight", () => ({
  codeToHtml: vi
    .fn()
    .mockResolvedValue('<pre class="shiki"><code>highlighted</code></pre>'),
}));
const fileViewer = vi.hoisted(() => {
  interface FakeViewer {
    container: HTMLElement;
    options: Record<string, unknown>;
    source?: Record<string, unknown>;
    scale: number;
    page: number;
    load: ReturnType<typeof vi.fn>;
    applyViewState: ReturnType<typeof vi.fn>;
    fitToView: ReturnType<typeof vi.fn>;
    search: ReturnType<typeof vi.fn>;
    updateOptions: ReturnType<typeof vi.fn>;
    [key: string]: unknown;
  }
  const state = {
    rendererId: "pdf",
    zoom: true,
    pageCount: 0,
    text: true,
    fail: false,
    instances: [] as FakeViewer[],
  };
  const contents: Record<string, string> = {
    pdf: '<div class="pdf-page"><span>PDF selected text</span></div>',
    "office-word-openxml":
      "<section><span>Document selected text</span></section>",
    image: '<img alt="" src="data:image/png;base64,aGVsbG8=">',
    video: "<video controls></video>",
    "spreadsheet-openxml": "<div data-pine-spreadsheet></div>",
  };
  function searchState(query: string, total: number, currentIndex: number) {
    return Promise.resolve({
      query,
      total,
      currentIndex,
      current: null,
      matches: [],
    });
  }
  function createViewer(
    container: HTMLElement,
    {
      options,
      onEvent,
    }: { options: Record<string, unknown>; onEvent: (event: unknown) => void },
  ): FakeViewer {
    const zoomState = () => ({
      scale: viewer.scale,
      label: `${Math.round(viewer.scale * 100)}%`,
      canZoomIn: true,
      canZoomOut: true,
      canReset: true,
      minScale: 0.25,
      maxScale: 4,
    });
    const viewState = () => ({ page: viewer.page, pageCount: state.pageCount });
    const viewer: FakeViewer = {
      container,
      options,
      onEvent,
      scale: 0.9,
      page: 1,
      load: vi.fn((source: Record<string, unknown>) => {
        viewer.source = source;
        if (state.fail)
          return Promise.reject(new Error("Unreadable document."));
        container.innerHTML = contents[state.rendererId] ?? "<div></div>";
        // Images report their size once loaded, after the viewer settles.
        const image = container.querySelector("img");
        if (image) Object.defineProperty(image, "complete", { value: false });
        return Promise.resolve({});
      }),
      getRenderer: () => ({ id: state.rendererId, load: () => undefined }),
      getCapabilities: () => ({ zoom: state.zoom }),
      getZoomState: zoomState,
      getViewState: viewState,
      getDocumentTextChunks: () => (state.text ? [{ text: "text" }] : []),
      applyViewState: vi.fn((next: { scale?: number; page?: number }) => {
        if (next.scale) viewer.scale = next.scale;
        if (next.page) viewer.page = next.page;
        return Promise.resolve(viewState());
      }),
      fitToView: vi.fn(() => {
        viewer.scale = 0.75;
        onEvent({ type: "zoom-change", payload: zoomState() });
        return Promise.resolve({ applied: true });
      }),
      search: vi.fn((query: string) => searchState(query, 2, 0)),
      nextSearchResult: vi.fn(() => searchState("", 2, 1)),
      previousSearchResult: vi.fn(),
      clearSearch: vi.fn(() => searchState("", 0, -1)),
      updateOptions: vi.fn(),
      destroy: vi.fn(() => Promise.resolve()),
    };
    state.instances.push(viewer);
    return viewer;
  }
  return { state, createViewer };
});
vi.mock("@file-viewer/core", () => ({
  createViewer: fileViewer.createViewer,
  setDefaultFileViewerAssetBaseUrl: vi.fn(),
}));
vi.mock("@file-viewer/preset-all", () => ({
  allRenderers: { id: "file-viewer-preset-all" },
  setDefaultFullAssetBaseUrl: vi.fn(),
}));
const pictures = vi.hoisted(() => ({
  capture: vi.fn(),
  render: vi.fn(),
}));
vi.mock("@/lib/areaCapture/picture", async (original) => ({
  ...(await original<typeof import("@/lib/areaCapture/picture")>()),
  // happy-dom draws nothing; the pixels are checked in a browser.
  capturePicture: pictures.capture,
  renderAreaImages: pictures.render,
}));
const info = { size: 2048, modifiedAt: "2026-09-04T12:00:00Z" };
const fileRequest = {
  projectId: "p1",
  folderId: "f1",
  relativePath: "src/main.py",
};
const file = {
  id: "file-1",
  kind: "file" as const,
  label: "main.py",
  source: "project" as const,
  ...fileRequest,
};
const presentedFile = {
  id: "file-2",
  kind: "file" as const,
  label: "report.md",
  source: "presented" as const,
  path: "/tmp/report.md",
  projectId: "p1",
};
const wrappers: ReturnType<typeof mount>[] = [];
function render(
  read: (request: unknown) => Promise<Preview>,
  readPresented: (request: unknown) => Promise<Preview> = vi.fn(),
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  // The window's first draft belongs to the previewed file's project.
  useContentTabsStore().setDraftProject("session-1", "p1");
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: {} }],
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response("document bytes"))),
  );
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      readProjectFilePreview: read,
      readPresentedFilePreview: readPresented,
      operateProjectFile: vi.fn().mockResolvedValue(undefined),
      operatePresentedFile: vi.fn().mockResolvedValue(undefined),
      setWatchedFilePreview: vi.fn().mockResolvedValue(undefined),
      onFilePreviewChanged: vi.fn().mockReturnValue(vi.fn()),
    },
  });
  const wrapper = mount(ProjectFilePreview, {
    props: { file },
    attachTo: document.body,
    global: { plugins: [pinia, router, createAppI18n("en-US")] },
  });
  wrappers.push(wrapper);
  return wrapper;
}
afterEach(() => {
  vi.restoreAllMocks();
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  cards.splice(0).forEach((card) => card.remove());
  Object.assign(fileViewer.state, {
    rendererId: "pdf",
    zoom: true,
    pageCount: 0,
    text: true,
    fail: false,
    instances: [],
  });
  window.getSelection()?.removeAllRanges();
  vi.mocked(codeToHtml).mockResolvedValue(
    '<pre class="shiki"><code>highlighted</code></pre>',
  );
});

async function mountedViewer(wrapper: ReturnType<typeof mount>) {
  await vi.waitFor(() => {
    expect(fileViewer.state.instances.length).toBeGreaterThan(0);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });
  await flushPromises();
  return fileViewer.state.instances.at(-1)!;
}

function documentPreview(url = "pine-project-media://preview/document") {
  return vi.fn().mockResolvedValue({ ...info, kind: "document", url });
}

function selectText(
  start: Node,
  startOffset: number,
  end: Node,
  endOffset: number,
) {
  const range = document.createRange();
  range.setStart(start, startOffset);
  range.setEnd(end, endOffset);
  window.getSelection()?.removeAllRanges();
  window.getSelection()?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
}

const cards: HTMLElement[] = [];

/** Stands in for the right sidebar's file cards, which the workbench draws. */
async function showFileCards(): Promise<void> {
  const workbench = useWorkbenchStore();
  for (const panel of [FILE_DETAILS_PANEL, FILE_COMMENTS_PANEL]) {
    const card = document.createElement("div");
    card.dataset.card = panel;
    document.body.append(card);
    cards.push(card);
    workbench.setFileCardTarget(panel, card);
  }
  await flushPromises();
}

/** Whether the file tab asks for the right sidebar. */
function sidebarOpen(wrapper: VueWrapper): boolean {
  const { file } = wrapper.props() as { file: { id: string } };
  return useWorkbenchStore().isFileOpen(file.id);
}

function inCards(selector: string): DOMWrapper<Element> {
  return new DOMWrapper(document.querySelector(`[data-card] ${selector}`));
}

/** Opens the right sidebar from the footer and returns the file's details. */
async function openDetails(wrapper: VueWrapper) {
  await wrapper.get('[data-action="toggle-sidebar"]').trigger("click");
  expect(sidebarOpen(wrapper)).toBe(true);
  if (!cards.length) await showFileCards();
  return inCards('[data-slot="preview-details"]');
}

/** One row of the details, by its key. */
function detail(
  details: Pick<DOMWrapper<Element>, "find">,
  key: string,
): string {
  const term = details.find(`[data-detail="${key}"]`);
  return term.exists()
    ? (term.element.nextElementSibling?.textContent?.trim() ?? "")
    : "";
}

describe("ProjectFilePreview", () => {
  it("keeps presentation line targets in the full preview and updates them without rereading", async () => {
    const read = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "# Report\nFirst line\nSecond line\n",
      encoding: "UTF-8",
    });
    const wrapper = render(read);
    const reveal = { line: 2, highlights: [{ start: 2, end: 2 }] };
    await wrapper.setProps({
      file: { ...file, relativePath: "report.md", reveal },
    });
    await flushPromises();
    expect(wrapper.findComponent(TextPreviewRenderer).props()).toMatchObject({
      mode: "code",
      reveal,
    });
    const reads = read.mock.calls.length;
    const next = { line: 3, highlights: [{ start: 3, end: 3 }] };
    await wrapper.setProps({
      file: { ...file, relativePath: "report.md", reveal: next },
    });
    await flushPromises();
    expect(wrapper.findComponent(TextPreviewRenderer).props("reveal")).toEqual(
      next,
    );
    expect(read).toHaveBeenCalledTimes(reads);
  });

  it.each(["project", "presented"] as const)(
    "passes the %s document URL through the actual Markdown preview renderer",
    async (source) => {
      const url =
        "pine-project-media://preview/?owner=7&" +
        (source === "project"
          ? "projectId=p1&folderId=f1&relativePath=Readings%2Freport.md"
          : "presented=1&path=%2Ftmp%2Freport.md");
      const read = vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "![案例配图](figures-dd/dd-01-vera-winthagen-eindhoven.png)",
        encoding: "UTF-8",
        url,
      });
      const wrapper = render(read, read);
      await wrapper.setProps({
        file:
          source === "project"
            ? { ...file, relativePath: "Readings/report.md" }
            : presentedFile,
      });
      await flushPromises();
      const imageUrl = new URL(wrapper.get("img").attributes("src")!);
      expect(imageUrl.searchParams.get("markdownImage")).toBe(
        "figures-dd/dd-01-vera-winthagen-eindhoven.png",
      );
      imageUrl.searchParams.delete("markdownImage");
      expect(imageUrl.href).toBe(new URL(url).href);
    },
  );

  function notifyPreviewChange(watchId?: string): void {
    const [request] = vi.mocked(window.pine.setWatchedFilePreview).mock
      .calls[0];
    const [listener] = vi.mocked(window.pine.onFilePreviewChanged).mock
      .calls[0];
    listener({ watchId: watchId ?? request.watchId });
  }

  it.each(["project", "presented"] as const)(
    "refreshes %s Markdown independently of file-tree events and keeps its scroll viewport",
    async (source) => {
      const read = vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "# Before",
        encoding: "UTF-8",
      });
      const wrapper = render(read, read);
      const target =
        source === "project"
          ? { ...file, relativePath: "report.md" }
          : presentedFile;
      await wrapper.setProps({ file: target });
      await flushPromises();
      const viewport = wrapper.get('[data-slot="scroll-area-viewport"]')
        .element as HTMLElement;
      Object.defineProperties(viewport, {
        scrollHeight: { configurable: true, value: 2000 },
        clientHeight: { configurable: true, value: 400 },
      });
      viewport.scrollTop = 640;
      read.mockResolvedValue({
        ...info,
        kind: "text",
        text: "# After",
        encoding: "UTF-8",
      });
      notifyPreviewChange();
      await flushPromises();
      expect(wrapper.get("h1").text()).toBe("After");
      expect(wrapper.get('[data-slot="scroll-area-viewport"]').element).toBe(
        viewport,
      );
      expect(viewport.scrollTop).toBe(640);
      expect(wrapper.get('[role="switch"]').attributes("aria-checked")).toBe(
        "true",
      );
      expect(window.pine.setWatchedFilePreview).toHaveBeenLastCalledWith({
        watchId: expect.any(String),
        target:
          source === "project"
            ? { source, ...fileRequest, relativePath: "report.md" }
            : { source, path: "/tmp/report.md" },
      });
    },
  );

  it("keeps source mode and both scroll axes during asynchronous refresh, then clamps a shorter file", async () => {
    const read = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "# Before",
      encoding: "UTF-8",
    });
    const wrapper = render(read);
    await wrapper.setProps({ file: { ...file, relativePath: "report.md" } });
    await flushPromises();
    await wrapper.get('[role="switch"]').trigger("click");
    await flushPromises();
    const viewport = wrapper.get('[data-slot="scroll-area-viewport"]')
      .element as HTMLElement;
    const code = wrapper.get(".code-preview-scroll").element as HTMLElement;
    Object.defineProperties(viewport, {
      scrollHeight: { configurable: true, value: 2000 },
      clientHeight: { value: 400 },
    });
    Object.defineProperties(code, {
      scrollWidth: { value: 1000 },
      clientWidth: { value: 400 },
    });
    viewport.scrollTop = 640;
    code.scrollLeft = 180;
    let resolve!: (value: Preview) => void;
    read.mockImplementationOnce(
      () =>
        new Promise<Preview>((done) => {
          resolve = done;
        }),
    );
    notifyPreviewChange();
    await flushPromises();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.get('[data-slot="scroll-area-viewport"]').element).toBe(
      viewport,
    );
    resolve({ ...info, kind: "text", text: "# After", encoding: "UTF-8" });
    await flushPromises();
    expect(wrapper.get('[role="switch"]').attributes("aria-checked")).toBe(
      "false",
    );
    expect(wrapper.find("h1").exists()).toBe(false);
    expect(viewport.scrollTop).toBe(640);
    expect(code.scrollLeft).toBe(180);
    Object.defineProperty(viewport, "scrollHeight", { value: 500 });
    read.mockResolvedValueOnce({
      ...info,
      kind: "text",
      text: "short",
      encoding: "UTF-8",
    });
    notifyPreviewChange();
    await flushPromises();
    expect(viewport.scrollTop).toBe(100);
  });

  it("restores through delayed DOM updates and stops restoring when the user scrolls", async () => {
    const read = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "# Before",
      encoding: "UTF-8",
    });
    const wrapper = render(read);
    await wrapper.setProps({ file: { ...file, relativePath: "report.md" } });
    await flushPromises();
    const viewport = wrapper.get('[data-slot="scroll-area-viewport"]')
      .element as HTMLElement;
    Object.defineProperties(viewport, {
      scrollHeight: { value: 2000 },
      clientHeight: { value: 400 },
    });
    viewport.scrollTop = 640;
    read.mockResolvedValue({
      ...info,
      kind: "text",
      text: "# After",
      encoding: "UTF-8",
    });
    notifyPreviewChange();
    await flushPromises();
    viewport.scrollTop = 0;
    wrapper
      .get('[data-slot="markdown-content"]')
      .element.append(document.createElement("p"));
    await new Promise((done) => setTimeout(done, 20));
    expect(viewport.scrollTop).toBe(640);
    viewport.dispatchEvent(new WheelEvent("wheel"));
    viewport.scrollTop = 200;
    wrapper
      .get('[data-slot="markdown-content"]')
      .element.append(document.createElement("p"));
    await new Promise((done) => setTimeout(done, 20));
    expect(viewport.scrollTop).toBe(200);
  });

  it("defers background updates, ignores unrelated subscriptions and releases its watch on unmount", async () => {
    const read = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "hi",
      encoding: "UTF-8",
    });
    const wrapper = render(read);
    await flushPromises();
    const count = read.mock.calls.length;
    notifyPreviewChange("unrelated-tab");
    await flushPromises();
    expect(read).toHaveBeenCalledTimes(count);
    await wrapper.setProps({ active: false });
    notifyPreviewChange();
    notifyPreviewChange();
    await flushPromises();
    expect(read).toHaveBeenCalledTimes(count);
    await wrapper.setProps({ active: true });
    await flushPromises();
    expect(read).toHaveBeenCalledTimes(count + 1);
    const [request] = vi.mocked(window.pine.setWatchedFilePreview).mock
      .calls[0];
    const unsubscribe = vi.mocked(window.pine.onFilePreviewChanged).mock
      .results[0].value;
    wrapper.unmount();
    expect(window.pine.setWatchedFilePreview).toHaveBeenLastCalledWith({
      watchId: request.watchId,
      target: null,
    });
    expect(unsubscribe).toHaveBeenCalled();
  });

  it("ignores an obsolete refresh response when another change arrives", async () => {
    const read = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "# Initial",
      encoding: "UTF-8",
    });
    const wrapper = render(read);
    await wrapper.setProps({ file: { ...file, relativePath: "report.md" } });
    await flushPromises();
    let resolve!: (value: Preview) => void;
    read
      .mockImplementationOnce(
        () =>
          new Promise<Preview>((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce({
        ...info,
        kind: "text",
        text: "# Newest",
        encoding: "UTF-8",
      });
    notifyPreviewChange();
    await flushPromises();
    notifyPreviewChange();
    await flushPromises();
    resolve({ ...info, kind: "text", text: "# Obsolete", encoding: "UTF-8" });
    await flushPromises();
    expect(wrapper.get("h1").text()).toBe("Newest");
  });

  it("renders HTML in a sandboxed frame, scales it and switches to source", async () => {
    const source = "<!doctype html><html><body><h1>Hello</h1></body></html>";
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: source,
        encoding: "UTF-8",
      }),
    );
    await wrapper.setProps({
      file: { ...file, relativePath: "public/index.html" },
    });
    await flushPromises();
    await vi.dynamicImportSettled();
    await flushPromises();
    const frame = wrapper.get('[data-slot="html-frame"]');
    expect(frame.attributes("sandbox")).toBe("allow-same-origin");
    expect(frame.attributes("srcdoc")).toContain("<h1>Hello</h1>");
    expect(frame.attributes("srcdoc")).toContain("default-src 'none'");

    const mode = wrapper.get('[role="switch"]');
    expect(mode.attributes("aria-checked")).toBe("true");
    const slider = wrapper.findComponent(Slider);
    slider.vm.$emit("update:modelValue", [150]);
    slider.vm.$emit("valueCommit", [150]);
    await flushPromises();
    expect(
      wrapper.get('[data-slot="html-frame"]').attributes("style"),
    ).toContain("scale(1.5)");

    await mode.trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-slot="html-frame"]').exists()).toBe(false);
    expect(wrapper.find("pre.shiki").exists()).toBe(true);
    expect(wrapper.findComponent(Slider).exists()).toBe(false);
  });

  it("steps the zoom through browser levels with ⌘ + / ⌘ − / ⌘ 0", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "<p>Hello</p>",
        encoding: "UTF-8",
      }),
    );
    await wrapper.setProps({
      file: { ...file, relativePath: "public/index.html" },
    });
    await flushPromises();
    await vi.dynamicImportSettled();
    await flushPromises();
    const press = async (key: string) => {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      });
      // The test environment's KeyboardEvent ignores modifier keys.
      Object.defineProperty(event, "metaKey", { value: true });
      wrapper.get('[data-slot="html-frame"]').element.dispatchEvent(event);
      await flushPromises();
      return event;
    };
    const frameScale = () =>
      wrapper.get('[data-slot="html-frame"]').attributes("style");

    expect((await press("=")).defaultPrevented).toBe(true);
    expect(frameScale()).toContain("scale(1.1)");
    await press("=");
    expect(frameScale()).toContain("scale(1.25)");
    await press("-");
    expect(frameScale()).toContain("scale(1.1)");
    await press("0");
    expect(frameScale()).toContain("scale(1)");
  });

  it("leaves gesture zoom to the viewer and drives its zoom from the slider", async () => {
    fileViewer.state.rendererId = "image";
    fileViewer.state.text = false;
    const wrapper = render(documentPreview());
    const viewer = await mountedViewer(wrapper);
    const metadata = () => wrapper.get('[role="toolbar"]').text();
    expect(metadata()).toContain("90%");

    // Pinch and Ctrl/⌘ + wheel reach the viewer, which zooms by itself.
    const pinch = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
      deltaY: -40,
    });
    wrapper.element.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(false);
    viewer.scale = 1.1;
    (viewer.onEvent as (event: unknown) => void)({
      type: "zoom-change",
      payload: (viewer.getZoomState as () => unknown)(),
    });
    await flushPromises();
    expect(metadata()).toContain("110%");
    expect(viewer.applyViewState).not.toHaveBeenCalled();

    // The slider zooms the document while it moves, not only on release.
    wrapper.findComponent(Slider).vm.$emit("update:modelValue", [130]);
    await vi.waitFor(() =>
      expect(viewer.applyViewState).toHaveBeenLastCalledWith(
        { scale: 1.3 },
        { notify: false },
      ),
    );
    expect(metadata()).toContain("130%");

    const fit = wrapper
      .findAll("button")
      .find((button) => button.text() === "Fit width")!;
    await fit.trigger("click");
    await flushPromises();
    expect(viewer.fitToView).toHaveBeenCalledWith("width");
    expect(metadata()).toContain("75%");
  });

  it("switches Markdown between source and rendered content and locates rendered selections", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "# Heading\n\nFirst **bold** line.\nSecond line.\n\n# Heading",
        encoding: "UTF-8",
      }),
    );
    await wrapper.setProps({ file: { ...file, relativePath: "notes.md" } });
    await flushPromises();
    const mode = wrapper.get('[role="switch"]');
    expect(mode.attributes("aria-checked")).toBe("true");
    expect(wrapper.find('[data-slot="markdown-content"]').exists()).toBe(true);
    expect(wrapper.findComponent(Slider).exists()).toBe(false);
    expect(wrapper.find("pre").exists()).toBe(false);
    const headings = wrapper.findAll("h1");
    expect(headings).toHaveLength(2);
    expect(wrapper.get("strong").text()).toBe("bold");
    const walker = document.createTreeWalker(
      headings[1].element,
      NodeFilter.SHOW_TEXT,
    );
    let text = walker.nextNode()!;
    while (text.textContent !== "Heading") text = walker.nextNode()!;
    selectText(text, 0, text, 7);
    await flushPromises();
    expect(wrapper.get('button[aria-haspopup="menu"]').text()).toBe(
      "Send selection to tab…",
    );

    showProject({
      id: "p1",
      name: "Project",
      schemaVersion: 1,
      createdAt: "",
      updatedAt: "",
      defaultFolderId: "f1",
      folders: [],
    });
    window.pine.inspectProjectAttachments = vi.fn().mockResolvedValue({
      attachments: [
        {
          name: "notes.md",
          path: "/notes.md",
          extension: "md",
          size: 10,
          modifiedAt: "",
        },
      ],
    });
    await wrapper.get('button[aria-haspopup="menu"]').trigger("click");
    await flushPromises();
    await new DOMWrapper(
      document.querySelector('[data-action="new-session"]'),
    ).trigger("click");
    await flushPromises();
    const store = useContentTabsStore();
    expect(
      store.attachmentsFor(store.fallbackActiveTabId!)[0].selection,
    ).toEqual({ startLine: 6, endLine: 6, text: "Heading" });
    await mode.trigger("click");
    await flushPromises();
    expect(wrapper.find("pre").exists()).toBe(true);
    expect(wrapper.get('button[aria-haspopup="menu"]').text()).toBe(
      "Send to tab…",
    );
    await wrapper.setProps({ file });
    await flushPromises();
    expect(wrapper.find('[role="switch"]').exists()).toBe(false);
  });

  it("snapshots source selections when the menu opens, including an exclusive next-line boundary", async () => {
    vi.mocked(codeToHtml).mockResolvedValue(
      "<pre><code><span>first</span>\n<span>second</span>\n<span>third</span></code></pre>",
    );
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "first\nsecond\nthird",
        encoding: "UTF-8",
      }),
    );
    await flushPromises();
    const spans = wrapper.findAll("pre code span");
    selectText(
      spans[1].element.firstChild!,
      1,
      spans[2].element.firstChild!,
      0,
    );
    await flushPromises();
    const trigger = wrapper.get('button[aria-haspopup="menu"]');
    expect(trigger.text()).toBe("Send selection to tab…");
    showProject({
      id: "p1",
      name: "Project",
      schemaVersion: 1,
      createdAt: "",
      updatedAt: "",
      defaultFolderId: "f1",
      folders: [],
    });
    window.pine.inspectProjectAttachments = vi.fn().mockResolvedValue({
      attachments: [
        {
          name: "main.py",
          path: "/main.py",
          extension: "py",
          size: 18,
          modifiedAt: "",
        },
      ],
    });
    await trigger.trigger("click");
    await flushPromises();
    window.getSelection()?.removeAllRanges();
    document.dispatchEvent(new Event("selectionchange"));
    await new DOMWrapper(document.querySelector('[role="menuitem"]')).trigger(
      "click",
    );
    await flushPromises();
    expect(
      useContentTabsStore().attachmentsFor("session-1")[0].selection,
    ).toEqual({ startLine: 2, endLine: 2, text: "econd\n" });
    expect(trigger.text()).toBe("Send to tab…");
  });

  it("shows file metadata and highlights read-only text", async () => {
    const read = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "print(1)\n",
      encoding: "UTF-8",
    });
    const wrapper = render(read);
    await flushPromises();
    expect(read).toHaveBeenCalledWith(fileRequest);
    expect(codeToHtml).toHaveBeenCalledWith(
      "print(1)\n",
      expect.objectContaining({ lang: "python" }),
    );
    // The sidebar is closed until asked for.
    expect(sidebarOpen(wrapper)).toBe(false);
    const metadata = await openDetails(wrapper);
    expect(detail(metadata, "type")).toBe("PY");
    expect(detail(metadata, "size")).toContain("2 KB");
    expect(detail(metadata, "modified")).toBeTruthy();
    expect(detail(metadata, "location")).toBe("src/main.py");
    expect(detail(metadata, "encoding")).toBe("UTF-8");
    expect(detail(metadata, "lines")).toBe("2");
    expect(metadata.text()).not.toContain("Read only");
    expect(wrapper.find("textarea, [contenteditable=true]").exists()).toBe(
      false,
    );
    expect(wrapper.find("pre.shiki").exists()).toBe(true);
  });

  it("previews a presented file through the presented-file channel", async () => {
    const readProject = vi.fn();
    const readPresented = vi.fn().mockResolvedValue({
      ...info,
      kind: "text",
      text: "# Report\n",
      encoding: "UTF-8",
    });
    const wrapper = render(readProject, readPresented);
    await wrapper.setProps({ file: presentedFile });
    await flushPromises();

    expect(readPresented).toHaveBeenCalledWith({ path: "/tmp/report.md" });
    const metadata = await openDetails(wrapper);
    expect(detail(metadata, "size")).toContain("2 KB");
    expect(detail(metadata, "location")).toBe("/tmp/report.md");
    // Without a project entry there are no comments, only details.
    expect(inCards('[data-slot="preview-annotation-panel"]').exists()).toBe(
      false,
    );
    // Sending to a session needs a project entry; opening does not.
    expect(wrapper.find('footer button[aria-haspopup="menu"]').exists()).toBe(
      false,
    );
    await wrapper.get('[data-action="open-default"]').trigger("click");
    expect(window.pine.operatePresentedFile).toHaveBeenCalledWith({
      action: "open",
      path: "/tmp/report.md",
    });
    expect(window.pine.operateProjectFile).not.toHaveBeenCalled();
  });

  it("reports a presented file that can no longer be read", async () => {
    const wrapper = render(
      vi.fn(),
      vi.fn().mockRejectedValue(new Error("not presented")),
    );
    await wrapper.setProps({ file: presentedFile });
    await flushPromises();
    expect(wrapper.text()).toContain("Unable to preview file");
  });

  it("lists only open session tabs and attaches the file through the footer menu", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "hi",
        encoding: "UTF-8",
      }),
    );
    const store = useContentTabsStore();
    const session = {
      id: "s1",
      name: "Review",
      createdAt: "",
      updatedAt: "",
      messageCount: 0,
    };
    store.bindSession("session-1", session);
    const draft = store.createSessionTab({ projectId: "p1" });
    // A session of another project cannot read this file.
    store.openSession({ ...session, id: "s2", name: "Elsewhere" }, "p2");
    store.openFile(fileRequest);
    showProject({
      id: "p1",
      name: "Project",
      schemaVersion: 1,
      createdAt: "",
      updatedAt: "",
      defaultFolderId: "f1",
      folders: [],
    });
    const attachment = {
      name: "main.py",
      path: "/project/src/main.py",
      extension: "py",
      size: 2,
      modifiedAt: "",
    };
    window.pine.inspectProjectAttachments = vi
      .fn()
      .mockResolvedValue({ attachments: [attachment] });
    await flushPromises();
    await wrapper.get('footer button[aria-haspopup="menu"]').trigger("click");
    await flushPromises();
    const choices = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(choices.map((item) => item.textContent?.trim())).toEqual([
      "Review",
      "New session",
      "Create session",
    ]);
    await new DOMWrapper(choices[1]).trigger("click");
    await flushPromises();
    expect(store.attachmentsFor(draft.id)).toEqual([attachment]);
    expect(store.attachmentsFor("session-1")).toEqual([]);
    expect(store.fallbackActiveTabId).toBe(draft.id);
    await wrapper.get('footer button[aria-haspopup="menu"]').trigger("click");
    await flushPromises();
    const separator = document.querySelector(
      '[data-slot="dropdown-menu-separator"]',
    );
    const createAction = document.querySelector('[data-action="new-session"]');
    expect(separator).not.toBeNull();
    expect(createAction).not.toBeNull();
    await new DOMWrapper(createAction).trigger("click");
    await flushPromises();
    const createdId = store.fallbackActiveTabId!;
    expect(createdId).not.toBe(draft.id);
    expect(store.tabs.find((tab) => tab.id === createdId)).toMatchObject({
      state: "draft",
    });
    expect(store.attachmentsFor(createdId)).toEqual([attachment]);
  });

  it("opens the sidebar at the first comment on a file, not later ones", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "hello world",
        encoding: "UTF-8",
      }),
    );
    await flushPromises();
    const menu = wrapper.findComponent(ProjectPreviewAnnotationMenu);
    const save = async (comment: string) => {
      menu.vm.$emit(
        "save-shape",
        {
          shape: {
            kind: "cells",
            cells: { startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 },
          },
          text: "hello",
          rect: () => new DOMRect(),
        },
        comment,
      );
      await flushPromises();
    };
    await showFileCards();
    const toggle = () => wrapper.get('[data-action="toggle-sidebar"]');
    const active = () =>
      inCards('[data-slot="preview-annotation-panel"] li.bg-muted');
    expect(sidebarOpen(wrapper)).toBe(false);
    expect(useWorkbenchStore().activeFile).toMatchObject({
      comments: true,
      commentCount: 0,
    });

    await save("First");
    expect(sidebarOpen(wrapper)).toBe(true);
    expect(active().text()).toContain("First");

    await toggle().trigger("click");
    await save("Second");
    expect(sidebarOpen(wrapper)).toBe(false);
    expect(active().text()).toContain("Second");
    expect(useWorkbenchStore().activeFile?.commentCount).toBe(2);
  });

  it("keeps the footer button sending the file while it has comments", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "text",
        text: "hello world",
        encoding: "UTF-8",
      }),
    );
    const store = useContentTabsStore();
    const draft = store.createSessionTab({ projectId: "p1" });
    store.openFile(fileRequest);
    showProject({
      id: "p1",
      name: "Project",
      schemaVersion: 1,
      createdAt: "",
      updatedAt: "",
      defaultFolderId: "f1",
      folders: [],
    });
    const attachment = {
      name: "main.py",
      path: "/project/src/main.py",
      extension: "py",
      size: 11,
      modifiedAt: "",
    };
    window.pine.inspectProjectAttachments = vi
      .fn()
      .mockResolvedValue({ attachments: [attachment] });
    await flushPromises();
    const button = () => wrapper.get('[data-action="send-to-tab"]');
    expect(button().attributes("data-variant")).toBe("outline");
    expect(button().text()).toBe("Send to tab…");

    const annotations = usePreviewAnnotationsStore();
    const key = annotationFileKey(fileRequest);
    for (const comment of ["Rename", "Shorter"])
      annotations.add(key, {
        mode: "code",
        anchor: {
          kind: "text",
          start: 0,
          end: 5,
          exact: "hello",
          prefix: "",
          suffix: "",
        },
        text: "hello",
        comment,
        version: "1",
      });
    await flushPromises();
    expect(button().attributes("data-variant")).toBe("outline");
    expect(button().text()).toBe("Send to tab…");

    await button().trigger("click");
    await flushPromises();
    await new DOMWrapper(
      document.querySelector('[data-action="new-session"]'),
    ).trigger("click");
    await flushPromises();
    const createdId = store.fallbackActiveTabId!;
    expect(createdId).not.toBe(draft.id);
    expect(store.quotesFor(createdId)).toEqual([]);
    expect(store.attachmentsFor(createdId)).toEqual([attachment]);
    expect(annotations.annotationsFor(key)).toHaveLength(2);

    // The Comments card sends the comments alone: each names its file. The
    // sidebar stays as it was.
    await openDetails(wrapper);
    wrapper
      .findComponent(ProjectPreviewAnnotationPanel)
      .vm.$emit("send", draft.id);
    await flushPromises();
    expect(store.quotesFor(draft.id).map((quote) => quote.comment)).toEqual([
      "Rename",
      "Shorter",
    ]);
    expect(store.quotesFor(draft.id)[0].file).toBe(attachment.path);
    expect(store.attachmentsFor(draft.id)).toEqual([]);
    expect(annotations.annotationsFor(key)).toEqual([]);
    expect(sidebarOpen(wrapper)).toBe(true);
  });

  describe("commenting on areas", () => {
    /** One PDF page, 500 × 1000 px on screen, with two lines of text. */
    const PAGE =
      '<div class="pdfViewer"><div class="page" data-page-number="3" style="--scale-factor: 2">' +
      '<div class="canvasWrapper"></div>' +
      '<div class="textLayer"><span data-y="110">Total 12</span><span data-y="810">Footer</span></div>' +
      "</div></div>";

    async function openPage(modifiedAt = info.modifiedAt) {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 500, 1_000),
      );
      vi.spyOn(Range.prototype, "getBoundingClientRect").mockImplementation(
        function (this: Range) {
          const y = Number(this.startContainer.parentElement?.dataset.y);
          return new DOMRect(60, y, 80, 10);
        },
      );
      pictures.capture.mockResolvedValue({
        blob: new Blob(["page"]),
        width: 1_000,
        height: 2_000,
      });
      pictures.render.mockImplementation((_picture, images: unknown[]) =>
        Promise.resolve(images.map(() => new Blob(["png"]))),
      );
      const wrapper = render(documentPreview());
      await wrapper.setProps({ file: { ...file, relativePath: "report.pdf" } });
      const viewer = await mountedViewer(wrapper);
      viewer.container.innerHTML = PAGE;
      const box = viewer.container.querySelector(".canvasWrapper")!;
      Object.defineProperties(box, {
        offsetWidth: { value: 500 },
        offsetHeight: { value: 1_000 },
      });
      let saved = 0;
      window.pine.savePastedAttachment = vi.fn(({ name }) => {
        saved += 1;
        return Promise.resolve({
          attachment: {
            name: name!,
            path: `/pine/${saved}.png`,
            extension: "png",
            kind: "file" as const,
            size: 3,
            modifiedAt: "",
          },
        });
      });
      window.pine.inspectProjectAttachments = vi.fn().mockResolvedValue({
        attachments: [
          {
            name: "report.pdf",
            path: "/project/report.pdf",
            extension: "pdf",
            size: 1,
            modifiedAt,
          },
        ],
      });
      const store = useContentTabsStore();
      const project = {
        id: "p1",
        name: "Project",
        schemaVersion: 1 as const,
        createdAt: "",
        updatedAt: "",
        defaultFolderId: "f1",
        folders: [],
      };
      showProject(project);
      await flushPromises();
      await showFileCards();
      return { wrapper, store, box };
    }

    async function drawArea(
      wrapper: VueWrapper,
      [left, top, right, bottom]: [number, number, number, number],
      comment: string,
    ) {
      await wrapper.get('[data-action="comment-on-area"]').trigger("click");
      const layer = wrapper.get('[data-slot="preview-annotation-drawing"]');
      (layer.element as HTMLElement).setPointerCapture = vi.fn();
      const at = (clientX: number, clientY: number) => ({
        button: 0,
        pointerId: 1,
        clientX,
        clientY,
      });
      await layer.trigger("pointerdown", at(left, top));
      await layer.trigger("pointermove", at(right, bottom));
      await layer.trigger("pointerup", at(right, bottom));
      await flushPromises();
      const box = new DOMWrapper(
        document.querySelector(
          '[data-slot="preview-annotation-menu"] textarea',
        ),
      );
      await vi.waitFor(() => expect(document.activeElement).toBe(box.element));
      await box.setValue(comment);
      await box.trigger("keydown", { key: "Enter" });
      await flushPromises();
    }

    async function send(wrapper: VueWrapper) {
      wrapper
        .findComponent(ProjectPreviewAnnotationPanel)
        .vm.$emit("send", "session-1");
      await flushPromises();
      await vi.waitFor(() =>
        expect(
          useContentTabsStore().quotesFor("session-1").length,
        ).toBeGreaterThan(0),
      );
    }

    it("sends a drawn box with its text, its place on the page and two images", async () => {
      const { wrapper, store, box } = await openPage();
      await drawArea(wrapper, [50, 100, 150, 150], "Wrong total");
      expect(pictures.capture).toHaveBeenLastCalledWith(box);
      await send(wrapper);
      expect(store.quotesFor("session-1")).toEqual([
        {
          text: "Total 12",
          file: "/project/report.pdf",
          comment: "Wrong total",
          location: "Page 3 · Area",
          areaPosition:
            "Area at 10% from the left, 10% from the top, 20% wide, 5% high (whole: 250 × 500 pt)",
          images: { area: "/pine/2.png", page: "/pine/1.png" },
        },
      ]);
      expect(
        store.attachmentsFor("session-1").map(({ name, path }) => [name, path]),
      ).toEqual([
        ["report.pdf · Page 3.png", "/pine/1.png"],
        ["report.pdf · Page 3 · Area.png", "/pine/2.png"],
      ]);
    });

    it("numbers several boxes on one page and shares images between them", async () => {
      const { wrapper, store } = await openPage();
      await drawArea(wrapper, [50, 100, 150, 150], "First");
      await drawArea(wrapper, [60, 140, 160, 190], "Second");
      await drawArea(wrapper, [50, 800, 150, 850], "Third");
      await send(wrapper);
      expect(store.quotesFor("session-1").map(({ images }) => images)).toEqual([
        { area: "/pine/2.png", page: "/pine/1.png", boxNumber: 1 },
        { area: "/pine/2.png", page: "/pine/1.png", boxNumber: 2 },
        { area: "/pine/3.png", page: "/pine/1.png", boxNumber: 3 },
      ]);
      expect(store.attachmentsFor("session-1")).toHaveLength(3);
    });

    it("starts a box at the page's edge when the drag begins outside it", async () => {
      const { wrapper, store } = await openPage();
      await drawArea(wrapper, [-40, -30, 150, 150], "Top corner");
      await send(wrapper);
      expect(store.quotesFor("session-1")[0].areaPosition).toMatch(
        /^Area at 0% from the left, 0% from the top/,
      );
    });

    it("says so when the file changed after the box was drawn", async () => {
      const { wrapper, store } = await openPage("2026-09-05T00:00:00Z");
      await drawArea(wrapper, [50, 100, 150, 150], "Wrong total");
      await send(wrapper);
      expect(store.quotesFor("session-1")[0].fileChanged).toMatch(
        /Go by the images/,
      );
    });

    it("sends the comment without images when the page cannot be captured", async () => {
      const { wrapper, store } = await openPage();
      pictures.capture.mockResolvedValue(undefined);
      await drawArea(wrapper, [50, 100, 150, 150], "Wrong total");
      await send(wrapper);
      const [quote] = store.quotesFor("session-1");
      expect(quote).toMatchObject({ text: "Total 12" });
      expect(quote.images).toBeUndefined();
      expect(store.attachmentsFor("session-1")).toEqual([]);
    });

    it("keeps the comments when an image cannot be saved", async () => {
      const { wrapper, store } = await openPage();
      await drawArea(wrapper, [50, 100, 150, 150], "Wrong total");
      window.pine.savePastedAttachment = vi
        .fn()
        .mockRejectedValue(new Error("disk full"));
      wrapper
        .findComponent(ProjectPreviewAnnotationPanel)
        .vm.$emit("send", "session-1");
      await flushPromises();
      expect(store.quotesFor("session-1")).toEqual([]);
      expect(
        inCards('[data-slot="preview-annotation-panel"]').text(),
      ).toContain("Wrong total");
    });
  });

  it("ignores stale reads when switching files", async () => {
    let first!: (preview: Preview) => void;
    const read = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Preview>((resolve) => {
            first = resolve;
          }),
      )
      .mockResolvedValueOnce({
        ...info,
        kind: "document",
        url: "pine-project-media://preview/image",
      });
    const wrapper = render(read);
    await flushPromises();
    await wrapper.setProps({ file: { ...file, relativePath: "photo.png" } });
    await flushPromises();
    first({ ...info, kind: "text", text: "old", encoding: "UTF-8" });
    await flushPromises();
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(wrapper.find("pre").exists()).toBe(false);
    // Images show straight from the media URL, without reading the bytes.
    const image = wrapper.get('[data-slot="image-preview"] img');
    expect(image.attributes("src")).toBe("pine-project-media://preview/image");
    Object.defineProperties(image.element, {
      naturalWidth: { value: 640 },
      naturalHeight: { value: 480 },
    });
    await image.trigger("load");
    expect(detail(await openDetails(wrapper), "dimensions")).toBe("640 × 480");
  });

  it("plays video with Pine's controls, dimensions and duration", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "video",
        url: "pine-project-media://preview/video",
      }),
    );
    await flushPromises();
    const video = wrapper.get("video");
    expect(video.attributes()).toMatchObject({
      src: "pine-project-media://preview/video",
      preload: "metadata",
    });
    expect(video.attributes("controls")).toBeUndefined();
    expect(video.attributes("autoplay")).toBeUndefined();
    expect(fileViewer.state.instances).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
    Object.defineProperties(video.element, {
      videoWidth: { value: 1920 },
      videoHeight: { value: 1080 },
      duration: { value: 65 },
    });
    await video.trigger("loadedmetadata");
    const metadata = await openDetails(wrapper);
    expect(detail(metadata, "dimensions")).toBe("1,920 × 1,080");
    expect(detail(metadata, "duration")).toBe("1:05");
    await video.trigger("error");
    expect(wrapper.text()).toContain("Unable to preview file");
  });

  it("pauses background video without resetting its playback position", async () => {
    const wrapper = render(
      vi.fn().mockResolvedValue({
        ...info,
        kind: "video",
        url: "pine-project-media://preview/video",
      }),
    );
    await flushPromises();
    const video = wrapper.get("video").element;
    const pause = vi.spyOn(video, "pause");
    video.currentTime = 42;
    await wrapper.setProps({ active: false });
    expect(pause).toHaveBeenCalledTimes(1);
    await wrapper.setProps({ active: true });
    expect(wrapper.get("video").element).toBe(video);
    expect(video.currentTime).toBe(42);
    expect(pause).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    expect(pause).toHaveBeenCalledTimes(2);
  });

  it("renders paged documents with page, search and inversion controls", async () => {
    fileViewer.state.pageCount = 3;
    const wrapper = render(documentPreview());
    useAppearanceStore().colorScheme = "dark";
    const viewer = await mountedViewer(wrapper);
    expect(fetch).toHaveBeenCalledWith(
      "pine-project-media://preview/document",
      expect.anything(),
    );
    expect(viewer.source).toMatchObject({ filename: "main.py" });
    expect(viewer.options).toMatchObject({
      pdf: { toolbar: false },
      locale: "en-US",
    });
    expect(detail(await openDetails(wrapper), "pages")).toBe("3");

    const surface = wrapper.get('[data-slot="file-viewer"]');
    const invertSwitch = wrapper.get('[role="switch"]');
    expect(invertSwitch.attributes("aria-checked")).toBe("true");
    expect(wrapper.get("footer label").text()).toBe("Invert colors");
    expect(surface.classes()).toContain("pine-file-viewer-inverted");
    // Inverted pages are light underneath, so the viewer stays in light mode.
    expect(surface.attributes("data-viewer-theme")).toBe("light");
    await invertSwitch.trigger("click");
    expect(surface.classes()).not.toContain("pine-file-viewer-inverted");
    expect(surface.attributes("data-viewer-theme")).toBe("dark");
    expect(viewer.updateOptions).toHaveBeenLastCalledWith({ theme: "dark" });

    await wrapper.get('[aria-label="Next page"]').trigger("click");
    await flushPromises();
    expect(viewer.applyViewState).toHaveBeenCalledWith(
      { page: 2 },
      { action: "page-step", source: "user" },
    );
    const page = wrapper.get<HTMLInputElement>('[aria-label="Page"]');
    expect(page.element.value).toBe("2");
    page.element.value = "9";
    await page.trigger("change");
    await flushPromises();
    expect(viewer.applyViewState).toHaveBeenLastCalledWith(
      { page: 3 },
      { action: "page-step", source: "user" },
    );

    const search = wrapper.get('input[type="search"]');
    await search.setValue("pine");
    await vi.waitFor(() => expect(viewer.search).toHaveBeenCalledWith("pine"));
    await flushPromises();
    expect(wrapper.get('[role="toolbar"]').text()).toContain("1/2");
    await search.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(wrapper.get('[role="toolbar"]').text()).toContain("2/2");

    const text = surface.get("span").element.firstChild!;
    selectText(text, 0, text, "PDF selected text".length);
    await surface.trigger("pointerup");
    expect(wrapper.get('button[aria-haspopup="menu"]').text()).toContain(
      "Send selection to tab",
    );
    await wrapper.get('[data-action="open-default"]').trigger("click");
    expect(window.pine.operateProjectFile).toHaveBeenCalledWith({
      action: "open",
      target: { folderId: "f1", projectId: "p1", relativePath: "src/main.py" },
    });
  });

  it("sends a spreadsheet cell range with its sheet location", async () => {
    fileViewer.state.rendererId = "spreadsheet-openxml";
    const wrapper = render(documentPreview());
    await mountedViewer(wrapper);
    const values = [
      ["Name", "Value"],
      ["Pine", 42],
    ];
    const table = wrapper.get("[data-pine-spreadsheet]")
      .element as HTMLElement & {
      pineSpreadsheet?: unknown;
    };
    table.pineSpreadsheet = {
      sheetName: () => "Sheet1",
      table: () => ({
        ctx: {
          selector: { enable: true, xArr: [0, 2], yArr: [0, 1] },
          database: {
            getVirtualBodyCell: (row: number, column: number) =>
              column === 0
                ? { column: { key: "__index" }, row: { __k: String(row) } }
                : {
                    column: { key: `c${column - 1}` },
                    row: { __k: String(row) },
                    getValue: () => values[row][column - 1],
                  },
          },
        },
      }),
    };
    await wrapper.get('[data-slot="file-viewer"]').trigger("pointerup");
    expect(
      wrapper
        .findComponent(FileViewerPreviewRenderer)
        .emitted("selectionChange")
        ?.at(-1)?.[0],
    ).toEqual({
      startLine: 1,
      endLine: 2,
      label: "Selected content · Sheet1!A1:B2",
      text: "Name\tValue\nPine\t42",
    });
    expect(wrapper.get('button[aria-haspopup="menu"]').text()).toContain(
      "Send selection to tab",
    );
  });

  it("shows the failed state when the document cannot be rendered", async () => {
    fileViewer.state.fail = true;
    const wrapper = render(documentPreview());
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain("Unable to preview file"),
    );
  });

  it("shows unsupported and error states and allows retrying", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new Error("missing"))
      .mockResolvedValueOnce({
        ...info,
        kind: "unsupported",
        reason: "too-large",
      });
    const wrapper = render(read);
    await flushPromises();
    expect(wrapper.text()).toContain("Unable to preview file");
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("2 MB");
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });

  it("shows a submitted artifact's kept version read-only in its tab", async () => {
    const text = (value: string) =>
      Promise.resolve({
        kind: "text" as const,
        text: value,
        encoding: "UTF-8",
        ...info,
      });
    const readPresented = vi.fn(() => text("old"));
    const wrapper = render(() => text("new"), readPresented);
    const version = {
      ref: { kind: "submission" as const, toolCallId: "submit-1" },
      time: 1,
      size: 3,
      state: "available" as const,
      current: false,
    };
    Object.assign(window.pine, {
      openArtifactVersion: vi.fn((request: unknown) => {
        structuredClone(request);
        return Promise.resolve({
          source: "presented",
          path: "/data/tmp/main.py",
        });
      }),
      saveArtifactVersion: vi.fn((request: unknown) => {
        structuredClone(request);
        return Promise.resolve({ saved: false });
      }),
    });
    expect(wrapper.find('[data-testid="artifact-version-menu"]').exists()).toBe(
      false,
    );
    await wrapper.setProps({
      file: {
        ...file,
        artifact: { sessionId: "s1", path: "/project/src/main.py" },
      },
    });
    await flushPromises();
    expect(wrapper.find('[data-testid="artifact-version-menu"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-action="send-to-tab"]').exists()).toBe(true);

    await useArtifactVersionStore().show("tab:file-1", version);
    await flushPromises();

    expect(readPresented).toHaveBeenCalledWith({ path: "/data/tmp/main.py" });
    expect(wrapper.find('[data-testid="artifact-version-bar"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-action="send-to-tab"]').exists()).toBe(false);
    expect(wrapper.find('[data-action="open-default"]').exists()).toBe(false);
    // A version has no sidebar cards of its own; the session's stay.
    expect(wrapper.find('[data-action="toggle-sidebar"]').exists()).toBe(false);
    expect(useWorkbenchStore().activeFile).toBeUndefined();
    expect(wrapper.get('[data-testid="version-metadata"]').text()).toBe(
      "PY · 2 KB",
    );

    await wrapper.get('[data-action="save-version"]').trigger("click");
    expect(window.pine.saveArtifactVersion).toHaveBeenCalledWith({
      projectId: file.projectId,
      sessionId: "s1",
      path: "/project/src/main.py",
      version: version.ref,
    });
  });
});
