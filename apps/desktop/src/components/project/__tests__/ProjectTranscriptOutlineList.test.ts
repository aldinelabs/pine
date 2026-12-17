import { FileTextIcon, ShieldBanIcon, SquareTerminal } from "@lucide/vue";
import { mount } from "@vue/test-utils";
import { nextTick, shallowRef } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineTranscriptMessage } from "@/stores/session";
import type { TurnOutline } from "../transcriptOutline";
import ProjectTranscriptOutlineList from "../ProjectTranscriptOutlineList.vue";

const VIEW_HEIGHT = 448;

function turn(id: string): PineTranscriptMessage {
  return {
    id,
    createdAt: "2026-09-01T00:00:00Z",
    role: "user",
    status: "complete",
    blocks: [{ type: "text", text: `Ask\n${id}` }],
  };
}

const done: TurnOutline = { tools: [], live: false };

/** The real virtualizer runs; only the menu's size is given. */
function mountList(
  turns: PineTranscriptMessage[],
  outlines: Record<string, TurnOutline>,
  activeId: string | null = null,
) {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
    VIEW_HEIGHT,
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(
    VIEW_HEIGHT,
  );
  const source = shallowRef<ReadonlyMap<string, TurnOutline>>(
    new Map(Object.entries(outlines)),
  );
  const wrapper = mount(ProjectTranscriptOutlineList, {
    attachTo: document.body,
    props: { turns, readOutlines: () => source.value, activeId },
    global: { plugins: [createAppI18n("en-US")] },
  });
  return { source, wrapper };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("ProjectTranscriptOutlineList", () => {
  it("shows the prompt, the tools' icons and the reply on lines of their own", async () => {
    const { wrapper } = mountList([turn("one")], {
      one: {
        tools: [
          { name: "read" },
          { name: "bash" },
          { name: "read_file" },
          { name: "bash", denied: true },
        ],
        reply: "All done.",
        live: false,
      },
    });
    await nextTick();
    const item = wrapper.get("button");
    const lines = [...item.element.children];
    expect(lines).toHaveLength(3);
    expect(lines[0].textContent).toBe("Ask one");
    expect(lines[2].textContent).toBe("All done.");
    const icons = item.get("[data-tool-icons]");
    expect(icons.element).toBe(lines[1]);
    // Two reading tools share an icon, shown once.
    expect(icons.element.children).toHaveLength(3);
    expect(icons.findAllComponents(FileTextIcon)).toHaveLength(1);
    expect(icons.findComponent(SquareTerminal).exists()).toBe(true);
    expect(icons.getComponent(ShieldBanIcon).classes()).toContain(
      "text-warning",
    );
    await item.trigger("click");
    expect(wrapper.emitted("select")).toEqual([["one"]]);
    wrapper.unmount();
  });

  it("leaves out the lines that have nothing to show", async () => {
    const { wrapper } = mountList([turn("a"), turn("b"), turn("c")], {
      a: { ...done, reply: "Hello" },
      b: { ...done, tools: [{ name: "bash" }] },
      c: { ...done, interactive: true },
    });
    await nextTick();
    const items = wrapper.findAll("button");
    expect(items.map((item) => item.element.children.length)).toEqual([
      2, 2, 2,
    ]);
    expect(items[0].find("[data-tool-icons]").exists()).toBe(false);
    expect(items[1].find('[data-slot="outline-reply"]').exists()).toBe(false);
    expect(items[2].get('[data-slot="outline-reply"]').text()).toBe(
      "[Interactive content]",
    );
    wrapper.unmount();
  });

  it("says a running turn is working until it writes, and makes room as it does", async () => {
    const { source, wrapper } = mountList([turn("a"), turn("b")], {
      a: done,
      b: { tools: [], live: true },
    });
    await nextTick();
    const last = () => wrapper.findAll("button")[1];
    expect(last().get('[data-slot="outline-reply"]').text()).toBe("Working");
    const before = last().element.style.height;
    source.value = new Map([
      ["a", done],
      ["b", { tools: [{ name: "bash" }], reply: "Let me look", live: true }],
    ]);
    await nextTick();
    await nextTick();
    expect(last().get('[data-slot="outline-reply"]').text()).toBe(
      "Let me look",
    );
    expect(parseInt(last().element.style.height)).toBeGreaterThan(
      parseInt(before),
    );
    wrapper.unmount();
  });

  it("mounts only the items in view of a long conversation, opened at the current turn", async () => {
    const turns = Array.from({ length: 2_000 }, (_, index) => turn(`${index}`));
    const { wrapper } = mountList(
      turns,
      Object.fromEntries(
        turns.map(({ id }) => [
          id,
          { tools: [{ name: "bash" }], reply: "Done", live: false },
        ]),
      ),
      "1000",
    );
    const menu = wrapper.get("nav");
    await nextTick();
    expect(wrapper.findAll("button").length).toBeLessThan(20);
    menu.element.dispatchEvent(new Event("scroll"));
    await nextTick();
    const items = wrapper.findAll("button");
    expect(items.length).toBeLessThan(20);
    const current = wrapper.get('[aria-current="location"]');
    expect(current.text()).toContain("Ask 1000");
    const style = (current.element as HTMLElement).style;
    expect(
      parseInt(style.top) + parseInt(style.height) / 2 - menu.element.scrollTop,
    ).toBe(VIEW_HEIGHT / 2);
    wrapper.unmount();
  });
});
