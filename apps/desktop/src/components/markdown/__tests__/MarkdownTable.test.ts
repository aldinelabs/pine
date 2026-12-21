import { flushPromises, mount } from "@vue/test-utils";
import { getMarkdown, parseMarkdownToStructure } from "markstream-vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import MarkdownTable from "../MarkdownTable.vue";

vi.mock("vue-sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const passthrough = { template: "<div><slot /></div>" };
const menuItemStub = {
  emits: ["select"],
  template:
    '<button v-bind="$attrs" @click="$emit(\'select\', $event)"><slot /></button>',
};

function tableNode(rows: number) {
  const body = Array.from(
    { length: rows },
    (_, index) => `| Item ${index + 1} | ${(index * 7) % 10} |`,
  ).join("\n");
  const [node] = parseMarkdownToStructure(
    `| Name | Score |\n| --- | --: |\n${body}\n`,
    getMarkdown(),
  );
  return node as never;
}

function mountTable(rows: number) {
  return mount(MarkdownTable, {
    props: { node: tableNode(rows) },
    global: {
      plugins: [createAppI18n("en-US")],
      stubs: {
        DropdownMenu: passthrough,
        DropdownMenuTrigger: passthrough,
        DropdownMenuContent: passthrough,
        DropdownMenuItem: menuItemStub,
      },
    },
  });
}

const saveExportedFile = vi.fn();

describe("MarkdownTable", () => {
  beforeEach(() => {
    saveExportedFile.mockResolvedValue({ saved: true });
    Object.assign(window, { pine: { saveExportedFile } });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("shows a short table whole, without a toolbar", () => {
    const wrapper = mountTable(10);
    expect(wrapper.findAll("tbody tr")).toHaveLength(10);
    expect(wrapper.find('[data-slot="markdown-table-toolbar"]').exists()).toBe(
      false,
    );
    expect(
      wrapper.get('[data-slot="markdown-table-scroll"]').attributes("style"),
    ).toBeUndefined();
  });

  it("keeps every row of a long table and scrolls past the first ten", async () => {
    // Header 40px tall, each body row 40px below it.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const index =
          this.tagName === "TR" && this.parentElement?.tagName === "TBODY"
            ? [...this.parentElement.children].indexOf(this)
            : -1;
        const top = index < 0 ? 0 : 40 + index * 40;
        return { top, bottom: index < 0 ? 0 : top + 40 } as DOMRect;
      },
    );
    const wrapper = mountTable(40);
    await flushPromises();
    expect(wrapper.findAll("tbody tr")).toHaveLength(40);
    expect(
      wrapper.get('[data-slot="markdown-table-scroll"]').attributes("style"),
    ).toContain("max-height: 440px");
    expect(
      wrapper.get('[data-slot="markdown-table-scroll"]').classes(),
    ).toContain("scroll-fade-y");
    // Vertical overscroll stays on, so the page scrolls on at the table's edge.
    expect(
      wrapper.get('[data-slot="markdown-table-scroll"]').classes(),
    ).not.toContain("overscroll-none");
    expect(wrapper.get('[data-testid="markdown-table-count"]').text()).toBe(
      "40 rows",
    );
  });

  it("searches and sorts the rows in place", async () => {
    const wrapper = mountTable(40);
    const names = () =>
      wrapper
        .findAll('[data-testid="markdown-table-row"]')
        .map((row) => row.find("td").text());

    await wrapper
      .get('[data-testid="markdown-table-search"]')
      .setValue("Item 3");
    expect(names()).toEqual([
      "Item 3",
      ...Array.from({ length: 10 }, (_, index) => `Item ${30 + index}`),
    ]);
    expect(wrapper.get('[data-testid="markdown-table-count"]').text()).toBe(
      "11 of 40 rows",
    );

    await wrapper.get('[data-testid="markdown-table-search"]').setValue("zzz");
    expect(wrapper.text()).toContain("No rows match your search.");

    await wrapper.get('[data-testid="markdown-table-search"]').setValue("");
    const sortByName = wrapper.findAll(
      '[data-testid="markdown-table-sort"]',
    )[0];
    await sortByName?.trigger("click");
    expect(names()[1]).toBe("Item 2");
    await sortByName?.trigger("click");
    expect(names()[0]).toBe("Item 40");
    expect(wrapper.find("th").attributes("aria-sort")).toBe("descending");
    await sortByName?.trigger("click");
    expect(names()[0]).toBe("Item 1");
    expect(names()[1]).toBe("Item 2");
  });

  it("sorts a short table by its headers", async () => {
    const wrapper = mountTable(5);
    const scores = () =>
      wrapper
        .findAll('[data-testid="markdown-table-row"]')
        .map((row) => row.findAll("td")[1]?.text());
    await wrapper
      .findAll('[data-testid="markdown-table-sort"]')[1]
      ?.trigger("click");
    expect(scores()).toEqual(["0", "1", "4", "7", "8"]);
  });

  it("exports the table as CSV", async () => {
    const wrapper = mountTable(20);
    await wrapper
      .get('[data-testid="markdown-table-export-csv"]')
      .trigger("click");
    await flushPromises();
    expect(saveExportedFile).toHaveBeenCalledOnce();
    const { fileName, data } = saveExportedFile.mock.calls[0][0] as {
      fileName: string;
      data: Uint8Array;
    };
    expect(fileName).toMatch(/^table-\d{8}-\d{6}\.csv$/);
    const lines = new TextDecoder().decode(data).split("\r\n");
    expect(lines[0]).toBe("Name,Score");
    expect(lines).toHaveLength(22);
    expect(lines[20]).toBe("Item 20,3");
  });

  it("exports the table as an Excel workbook", async () => {
    const wrapper = mountTable(20);
    await wrapper
      .get('[data-testid="markdown-table-export-xlsx"]')
      .trigger("click");
    await vi.waitFor(() => expect(saveExportedFile).toHaveBeenCalledOnce());
    const { fileName } = saveExportedFile.mock.calls[0][0] as {
      fileName: string;
    };
    expect(fileName).toMatch(/\.xlsx$/);
  });
});
