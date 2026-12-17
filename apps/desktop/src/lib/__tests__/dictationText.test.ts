import { describe, expect, it } from "vitest";
import { DictationText, type TextSelection } from "../dictationText";

/** A text box that applies edits and keeps its caret, as the composer does. */
function textBox(text = "", selection?: TextSelection) {
  const dictated = new DictationText(text);
  const box = {
    text,
    draft: () =>
      dictated.draft &&
      box.text.slice(dictated.draft.start, dictated.draft.end),
    selection: selection ?? { start: text.length, end: text.length },
    hear(id: string, heard: string, final = false) {
      const edit = dictated.apply({ id, text: heard, final }, box.selection);
      if (!edit) return;
      box.selection = edit.moveSelection(box.selection);
      box.text = edit.text;
    },
    type(value: string) {
      const { start, end } = box.selection;
      box.text = box.text.slice(0, start) + value + box.text.slice(end);
      box.selection = {
        start: start + value.length,
        end: start + value.length,
      };
      dictated.edited(box.text);
    },
  };
  return box;
}

describe("DictationText", () => {
  it("rewrites the stretch being spoken and goes on after it", () => {
    const box = textBox();
    box.hear("mic-0", "hello word");
    box.hear("mic-0", "Hello, world.", true);
    box.hear("mic-1", "how");
    expect(box.text).toBe("Hello, world. how");
    box.hear("mic-1", "How are you?", true);
    expect(box.text).toBe("Hello, world. How are you?");
    expect(box.selection.start).toBe(box.text.length);
  });

  it("joins Chinese without spaces", () => {
    const box = textBox("请");
    box.hear("mic-0", "打开设置。", true);
    box.hear("mic-1", "然后关闭", true);
    expect(box.text).toBe("请打开设置。然后关闭");
    // macOS writes "关闭 ，".
    box.hear("mic-2", "关闭 ，再打开", true);
    expect(box.text).toBe("请打开设置。然后关闭关闭，再打开");
  });

  it("writes at the caret and replaces what is selected", () => {
    const box = textBox("Fix the bug today", { start: 8, end: 11 });
    box.hear("mic-0", "typo");
    box.hear("mic-0", "typo and the test", true);
    expect(box.text).toBe("Fix the typo and the test today");
    expect(box.selection).toEqual({ start: 25, end: 25 });

    const middle = textBox("one three", { start: 4, end: 4 });
    middle.hear("mic-0", "two", true);
    expect(middle.text).toBe("one two three");
  });

  it("keeps its place while the user types elsewhere", () => {
    const box = textBox("a b");
    box.hear("mic-0", "spoken");
    box.selection = { start: 0, end: 0 };
    box.type("new ");
    box.hear("mic-0", "spoken words", true);
    expect(box.text).toBe("new a b spoken words");
    expect(box.selection).toEqual({ start: 4, end: 4 });
  });

  it("puts the next stretch after what was typed meanwhile", () => {
    const box = textBox();
    box.hear("mic-0", "First.", true);
    box.type(" Typed.");
    box.hear("mic-1", "Second.", true);
    expect(box.text).toBe("First. Typed. Second.");
  });

  it("keeps the user's correction of the stretch being spoken", () => {
    const box = textBox();
    box.hear("mic-0", "open pin");
    box.selection = { start: 5, end: 8 };
    box.type("Pine");
    box.hear("mic-0", "open pin settings");
    expect(box.text).toBe("open Pine settings");
    // Heard differently: what the user wrote still stays.
    box.hear("mic-0", "opening settings", true);
    expect(box.text).toBe("open Pine settings");
    box.hear("mic-1", "now", true);
    expect(box.text).toBe("open Pine settings now");
  });

  it("marks only what may still change", () => {
    const box = textBox("Please");
    expect(box.draft()).toBeNull();
    box.hear("mic-0", "open pin");
    expect(box.draft()).toBe(" open pin");
    // What the user corrected is theirs, so it is settled.
    box.selection = { start: 12, end: 15 };
    box.type("Pine");
    expect(box.draft()).toBeNull();
    box.hear("mic-0", "open pin settings");
    expect(box.draft()).toBe(" settings");
    box.hear("mic-0", "open pin settings", true);
    expect(box.draft()).toBeNull();
    box.hear("mic-1", "now");
    expect(box.draft()).toBe(" now");
  });

  it("does not bring back a message the user cleared", () => {
    const box = textBox();
    box.hear("mic-0", "never mind");
    box.selection = { start: 0, end: box.text.length };
    box.type("");
    box.hear("mic-0", "never mind", true);
    expect(box.text).toBe("");
  });

  it("leaves the message alone when nothing was said", () => {
    const box = textBox("keep", { start: 0, end: 4 });
    box.hear("mic-0", "", true);
    expect(box.text).toBe("keep");
  });
});
