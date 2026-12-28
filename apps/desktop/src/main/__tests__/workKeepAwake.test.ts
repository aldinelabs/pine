import { expect, it, vi } from "vitest";
import { WorkKeepAwake } from "../workKeepAwake";

function setup(on: boolean) {
  const state = { on };
  const block = vi.fn();
  const keepAwake = new WorkKeepAwake({ isOn: () => state.on, block });
  return {
    keepAwake,
    held: () => block.mock.lastCall?.[0] as boolean | undefined,
    turn: (next: boolean) => {
      state.on = next;
      keepAwake.refresh();
    },
  };
}

it("holds the computer awake from the start of the work to its end", () => {
  const { keepAwake, held } = setup(true);
  keepAwake.setWorking(true);
  expect(held()).toBe(true);
  keepAwake.setWorking(false);
  expect(held()).toBe(false);
});

it("never does while the setting is off", () => {
  const { keepAwake, held } = setup(false);
  keepAwake.setWorking(true);
  expect(held()).toBe(false);
});

it("follows the setting in the middle of the work, and only then", () => {
  const { keepAwake, held, turn } = setup(true);
  keepAwake.setWorking(true);
  turn(false);
  expect(held()).toBe(false);
  turn(true);
  expect(held()).toBe(true);
  keepAwake.setWorking(false);
  turn(false);
  turn(true);
  expect(held()).toBe(false);
});
