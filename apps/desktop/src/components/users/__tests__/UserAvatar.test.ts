import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import UserAvatar from "../UserAvatar.vue";

const PICTURE = "https://account.example/avatars/1";
const mountAvatar = (picture?: string) =>
  mount(UserAvatar, {
    props: { name: "ada", avatar: null, color: "green", picture },
  });

it("shows the initial until the picture has loaded", async () => {
  const wrapper = mountAvatar(PICTURE);
  expect(wrapper.text()).toBe("A");
  expect(wrapper.get("img").attributes()).toMatchObject({
    src: PICTURE,
    referrerpolicy: "no-referrer",
  });
  await wrapper.get("img").trigger("load");
  expect(wrapper.text()).toBe("");
  await wrapper.setProps({ picture: undefined });
  expect(wrapper.text()).toBe("A");
  expect(wrapper.find("img").exists()).toBe(false);
});

it("goes back to the initial for a picture that does not load", async () => {
  const wrapper = mountAvatar(PICTURE);
  await wrapper.get("img").trigger("error");
  expect(wrapper.find("img").exists()).toBe(false);
  expect(wrapper.text()).toBe("A");
  window.dispatchEvent(new Event("online"));
  await wrapper.vm.$nextTick();
  expect(wrapper.get("img").attributes("src")).toBe(PICTURE);
  await wrapper.get("img").trigger("error");
  await wrapper.setProps({ picture: `${PICTURE}2` });
  expect(wrapper.get("img").attributes("src")).toBe(`${PICTURE}2`);
});
