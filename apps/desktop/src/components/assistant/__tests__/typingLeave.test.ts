import { afterEach, describe, expect, it, vi } from "vitest";
import { leaveTypingBubble } from "../typingLeave";

const OUT = { duration: 500, easing: "cubic-bezier(0.7, 0, 0.84, 0)" };

function row(joined: boolean) {
  const layout = document.createElement("div");
  layout.className = "session-layout";
  const list = document.createElement("div");
  const item = document.createElement("div");
  if (joined) item.dataset.joined = "";
  const bubble = document.createElement("div");
  bubble.dataset.slot = "bubble";
  item.append(bubble);
  list.append(item);
  const composer = document.createElement("form");
  composer.dataset.slot = "session-composer";
  layout.append(list, composer);
  document.body.append(layout);
  bubble.getBoundingClientRect = () => ({ top: 300 }) as DOMRect;
  composer.getBoundingClientRect = () => ({ top: 620 }) as DOMRect;
  return { item, bubble };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("leaveTypingBubble", () => {
  it("sinks back into the composer as it fades, and closes its room", () => {
    const animate = vi.fn(
      () =>
        Object.assign(new EventTarget(), {
          finished: Promise.resolve(),
        }) as unknown as Animation,
    );
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const { item } = row(false);
    const done = vi.fn();

    leaveTypingBubble(item, done);

    expect(animate).toHaveBeenCalledWith(
      [
        { transform: "none", opacity: 1 },
        { transform: "translateY(320px)", opacity: 0 },
      ],
      { ...OUT, fill: "forwards" },
    );
    expect(done).not.toHaveBeenCalled();
    // Done once its room has closed.
    const collapse = animate.mock.results.at(-1)?.value as Animation;
    collapse.dispatchEvent(new Event("finish"));
    expect(done).toHaveBeenCalledOnce();
  });

  it("sinks into the composer too when it was joined under a reply", () => {
    const animate = vi.fn(
      () =>
        Object.assign(new EventTarget(), {
          finished: Promise.resolve(),
        }) as unknown as Animation,
    );
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const { item } = row(true);

    leaveTypingBubble(item, () => {});

    expect(animate).toHaveBeenCalledWith(
      [
        { transform: "none", opacity: 1 },
        { transform: "translateY(320px)", opacity: 0 },
      ],
      { ...OUT, fill: "forwards" },
    );
  });
});
