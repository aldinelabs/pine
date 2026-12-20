import { flushPromises, mount } from "@vue/test-utils";
import { getMarkdown, parseMarkdownToStructure } from "markstream-vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import MarkdownTable from "../MarkdownTable.vue";
import MarkdownTableDialog from "../MarkdownTableDialog.vue";

vi.mock("@tanstack/vue-virtual", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/vue-virtual")>();
  const { withAllRows } =
    await import("@/components/models/__tests__/helpers/virtualRows");
  return { ...actual, useVirtualizer: withAllRows(actual.useVirtualizer) };
});

vi.mock("vue-sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const passthrough = { template: "<div><slot /></div>" };
const dialogStub = {
  props: ["open"],
  template: '<div v-if="open" data-dialog><slot /></div>',
};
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
        Dialog: dialogStub,
        DialogContent: passthrough,
        DialogHeader: passthrough,
        DialogTitle: passthrough,
        DialogDescription: passthrough,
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
  afterEach(() => vi.clearAllMocks());

  it("shows a short table whole", () => {
    const wrapper = mountTable(15);
    expect(wrapper.findAll("tbody tr")).toHaveLength(15);
    expect(wrapper.find('[data-slot="markdown-table-footer"]').exists()).toBe(
      false,
    );
  });

  it("collapses a long table to its first rows", () => {
    const wrapper = mountTable(40);
    expect(wrapper.findAll("tbody tr")).toHaveLength(10);
    expect(wrapper.get('[data-slot="markdown-table-footer"]').text()).toContain(
      "Showing 10 of 40 rows",
    );
  });

  it("opens every row in a dialog that searches and sorts", async () => {
    const wrapper = mountTable(40);
    await wrapper
      .get('[data-testid="markdown-table-show-all"]')
      .trigger("click");
    await flushPromises();
    const dialog = wrapper.getComponent(MarkdownTableDialog);
    const rows = () =>
      dialog.findAll('[data-testid="markdown-table-dialog-row"]');
    expect(rows()).toHaveLength(40);
    expect(dialog.text()).toContain("Rows: 40 · Columns: 2");

    await dialog
      .get('[data-testid="markdown-table-search"]')
      .setValue("Item 3");
    expect(rows().map((row) => row.find("td").text())).toEqual([
      "3",
      "30",
      "31",
      "32",
      "33",
      "34",
      "35",
      "36",
      "37",
      "38",
      "39",
    ]);

    await dialog.get('[data-testid="markdown-table-search"]').setValue("");
    const sortButtons = dialog.findAll('[data-testid="markdown-table-sort"]');
    await sortButtons[0].trigger("click");
    await sortButtons[0].trigger("click");
    expect(rows()[0].findAll("td")[1].text()).toBe("Item 40");
    await sortButtons[0].trigger("click");
    expect(rows()[0].findAll("td")[1].text()).toBe("Item 1");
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
