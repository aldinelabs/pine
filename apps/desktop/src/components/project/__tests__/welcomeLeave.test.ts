import { afterEach, describe, expect, it, vi } from "vitest";
import { leaveWelcome } from "../welcomeLeave";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("leaveWelcome", () => {
  it("fades out where it stands, out of the layout, and then goes", () => {
    const fade = new EventTarget();
    const animate = vi
      .spyOn(HTMLElement.prototype, "animate")
      .mockReturnValue(fade as Animation);
    const element = document.createElement("div");
    Object.defineProperties(element, {
      offsetLeft: { value: 12 },
      offsetTop: { value: 32 },
      offsetWidth: { value: 600 },
      offsetHeight: { value: 400 },
    });
    const done = vi.fn();

    leaveWelcome(element, done);

    expect(element.style).toMatchObject({
      position: "absolute",
      left: "12px",
      top: "32px",
      width: "600px",
      height: "400px",
    });
    expect(animate).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({
        duration: 500,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      }),
    );
    expect(done).not.toHaveBeenCalled();
    fade.dispatchEvent(new Event("finish"));
    expect(done).toHaveBeenCalledOnce();
  });

  it("goes at once with reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const animate = vi.spyOn(HTMLElement.prototype, "animate");
    const done = vi.fn();
    leaveWelcome(document.createElement("div"), done);
    expect(done).toHaveBeenCalledOnce();
    expect(animate).not.toHaveBeenCalled();
  });
});
