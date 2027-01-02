import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, disposePinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type {
  AldineAccountApi,
  AldineAccountReferralsResult,
  OctavoReferralReward,
  OctavoReferrals,
} from "@/shared/aldineAccount";
import type { OctavoServedContent } from "@/shared/octavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import AldineAccountSettings from "../AldineAccountSettings.vue";

const SECTION = '[data-testid="octavo-referrals"]';
const URL = "https://account.example/join/7KQ2MXRP";
const at = "2027-03-07T12:00:00.000Z";
const RULES: OctavoServedContent["referrals"] = {
  open: true,
  notes: {
    friend: "A friend gets a week.",
    used: "You get 150 credits.",
    paid: null,
    credits: "They expire.",
    review: null,
    limit: null,
    pause: "Paused until one subscribes.",
  },
};
const NONE: OctavoReferrals = {
  open: true,
  canInvite: true,
  link: null,
  places: { total: 5, left: 3, resetsAt: null },
  isPaused: false,
  credits: { given: 0, pending: 0 },
  friends: [],
};
const reward = (change: Partial<OctavoReferralReward>) => ({
  for: "used",
  credits: 150,
  state: "granted",
  ...change,
});

const referrals = vi.fn<AldineAccountApi["referrals"]>();
const createReferralLink = vi.fn<AldineAccountApi["createReferralLink"]>();
const writeText = vi.fn(() => Promise.resolve());
let content: OctavoServedContent;
const cleanups: (() => void)[] = [];

const answer = (
  change: Partial<OctavoReferrals> = {},
): AldineAccountReferralsResult => ({
  ok: true,
  referrals: { ...NONE, ...change },
});

async function mountSettings() {
  const pinia = createPinia();
  setActivePinia(pinia);
  await useAldineAccountStore().connect();
  const wrapper = mount(AldineAccountSettings, {
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  cleanups.push(() => {
    wrapper.unmount();
    disposePinia(pinia);
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.clearAllMocks();
  content = { referrals: RULES };
  referrals.mockResolvedValue(answer());
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      aldineAccount: {
        status: () => Promise.resolve({ state: "signed-in", name: "Ada" }),
        usage: () =>
          Promise.resolve({
            status: "ready",
            usage: {
              plan: "free",
              windows: [{ id: "week", usedPercent: 1, resetsAt: null }],
              subscription: null,
            },
          }),
        content: () => Promise.resolve(content),
        planDiscounts: () => Promise.resolve({}),
        creditPacks: () => Promise.resolve({ ok: true, packs: [] }),
        referrals,
        createReferralLink,
        onChanged: () => () => undefined,
      },
    },
  });
});
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  Reflect.deleteProperty(window, "pine");
});

it("shows nothing, and asks nothing, where Octavo has no rules", async () => {
  content = {};
  const wrapper = await mountSettings();
  expect(referrals).not.toHaveBeenCalled();
  expect(wrapper.text()).not.toContain("Invite");
});

it.each<[string, () => Promise<AldineAccountReferralsResult>]>([
  [
    "an account that may not and never did",
    () => Promise.resolve(answer({ canInvite: false })),
  ],
  [
    "no connection",
    () => Promise.resolve({ ok: false, problem: "unreachable" }),
  ],
  ["an older Pine", () => Promise.reject(new Error("no such channel"))],
])("shows nothing for %s", async (_name, read) => {
  referrals.mockImplementation(read);
  const wrapper = await mountSettings();
  expect(referrals).toHaveBeenCalledOnce();
  expect(wrapper.find(SECTION).exists()).toBe(false);
});

it("has Octavo's own sentences, and makes and copies the link", async () => {
  const wrapper = await mountSettings();
  const section = wrapper.get(SECTION);
  const rules = section.get('[data-testid="octavo-referrals-rules"]');
  expect(rules.text()).toContain("A friend gets a week.");
  expect(rules.findAll("li").map((rule) => rule.text())).toEqual([
    "You get 150 credits.",
    "They expire.",
  ]);
  expect(section.text()).not.toContain("Paused");
  expect(section.get('[data-testid="octavo-referrals-places"]').text()).toBe(
    "Rewards left for friends' use3 / 5",
  );

  createReferralLink.mockResolvedValueOnce({
    ok: false,
    problem: "unreachable",
  });
  const create = section.get('[data-testid="octavo-referrals-create"]');
  await create.trigger("click");
  await flushPromises();
  expect(section.get('[role="alert"]').text()).toContain(
    "could not be reached",
  );

  createReferralLink.mockResolvedValueOnce(
    answer({ link: { url: URL, works: true } }),
  );
  await create.trigger("click");
  await flushPromises();
  expect(section.find('[role="alert"]').exists()).toBe(false);
  expect(
    section.get<HTMLInputElement>('[data-testid="octavo-referrals-link"]')
      .element.value,
  ).toBe(URL);
  const copy = section.get('[data-testid="octavo-referrals-copy"]');
  expect(copy.text()).toBe("Copy link");
  await copy.trigger("click");
  expect(writeText).toHaveBeenCalledWith(URL);
});

it("opens the page with all the rules, where Octavo names one", async () => {
  const button = '[data-testid="octavo-referrals-full-rules"]';
  expect((await mountSettings()).find(button).exists()).toBe(false);

  const rulesUrl = "https://aldine.example/en/octavo/referrals/";
  content = { referrals: { ...RULES, rulesUrl } };
  const openExternalUrl = vi.fn(() => Promise.resolve());
  Object.assign(window.pine, { openExternalUrl });
  const link = (await mountSettings()).get(button);
  expect(link.text()).toBe("Read the full rules");
  await link.trigger("click");
  expect(openExternalUrl).toHaveBeenCalledExactlyOnceWith(rulesUrl);
});

it("tells how far each friend got, without words for what is new", async () => {
  referrals.mockResolvedValue(
    answer({
      link: { url: URL, works: true },
      places: { total: 5, left: 0, resetsAt: at },
      isPaused: true,
      credits: { given: 1_150, pending: 300 },
      friends: [
        {
          number: 1,
          state: "paid",
          joinedAt: at,
          rewards: [
            reward({ at, expiresAt: at }),
            reward({ for: "paid", credits: 300, state: "pending", at }),
          ],
        },
        {
          number: 2,
          state: "used",
          rewards: [reward({ state: "none", reason: "no_place" })],
        },
        {
          number: 3,
          state: "levitating",
          rewards: [
            reward({ state: "teleported" }),
            reward({ state: "none", reason: "mercury" }),
            reward({ for: "novel", state: "review" }),
          ],
        },
      ],
    }),
  );
  const wrapper = await mountSettings();
  const section = wrapper.get(SECTION);
  const friend = (number: number) =>
    section.get(`[data-testid="octavo-friend-${number}"]`).text();
  expect(
    section.findAll('[role="listitem"]').map((item) => item.text().slice(0, 8)),
  ).toEqual(["Friend 3", "Friend 2", "Friend 1"]);
  expect(friend(1)).toContain("Mar 7, 2027");
  expect(friend(1)).toContain("Has subscribed");
  expect(friend(1)).toContain("150 credits received, valid until Mar 7, 2027");
  expect(friend(1)).toContain("300 credits expected on Mar 7, 2027");
  expect(friend(2)).toContain("No credits, as the limit was reached");
  expect(friend(3).replace(/\s+/g, " ")).toBe(
    "Friend 3 150 credits being checked",
  );
  expect(section.text()).not.toMatch(/levitating|teleported|mercury|novel/);
  expect(section.text()).not.toContain("preferences.");

  expect(
    section.get('[data-testid="octavo-referrals-given"]').text(),
  ).toContain("1,150");
  const places = section.get('[data-testid="octavo-referrals-places"]').text();
  expect(places).toContain("Your link still works");
  expect(places).toContain("All of them return on Mar 7, 2027.");
  expect(section.text()).toContain("Paused until one subscribes.");
  expect(section.text()).toContain("You do not see their names");
});

it("lists the newest friends first, and all of them on request", async () => {
  referrals.mockResolvedValue(
    answer({
      friends: Array.from({ length: 7 }, (_, index) => ({
        number: index + 1,
        state: "trial",
        rewards: [],
      })),
    }),
  );
  const wrapper = await mountSettings();
  const section = wrapper.get(SECTION);
  const count = () => section.findAll('[role="listitem"]').length;
  expect(count()).toBe(5);
  const all = section.get('[data-testid="octavo-referrals-show-all"]');
  expect(all.text()).toBe("Show all (7)");
  await all.trigger("click");
  expect(count()).toBe(7);
});

it("calls it limited in time only while new friends are let in", async () => {
  const badge = async () =>
    (await mountSettings()).find('[data-testid="octavo-referrals-limited"]');
  expect((await badge()).text()).toBe("Limited time");
  referrals.mockResolvedValue(answer({ open: false, canInvite: false }));
  expect((await badge()).exists()).toBe(false);
  // Nor to somebody whose own link was turned off.
  referrals.mockResolvedValue(
    answer({
      canInvite: false,
      link: { url: URL, works: false },
      friends: [{ number: 1, state: "trial", rewards: [] }],
    }),
  );
  expect((await badge()).exists()).toBe(false);
});

it("says when the places return once one was used, by Octavo's calendar", async () => {
  const resetsAt = "2027-02-01T00:00:00.000Z";
  const places = async (left: number) => {
    referrals.mockResolvedValue(
      answer({ places: { total: 2, left, resetsAt } }),
    );
    return (await mountSettings())
      .get('[data-testid="octavo-referrals-places"]')
      .text();
  };
  const zone = process.env.TZ;
  // It is still January there.
  process.env.TZ = "America/Vancouver";
  try {
    expect(await places(1)).toContain("All of them return on Feb 1, 2027.");
    expect(await places(2)).not.toContain("return");
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

it("keeps showing what was begun once invitations stopped", async () => {
  referrals.mockResolvedValue(
    answer({
      open: false,
      canInvite: false,
      link: { url: URL, works: false },
      friends: [{ number: 1, state: "trial", rewards: [] }],
    }),
  );
  const wrapper = await mountSettings();
  const section = wrapper.get(SECTION);
  expect(section.text()).toContain(
    "New invitations aren’t being accepted right now.",
  );
  expect(section.find('[data-testid="octavo-referrals-copy"]').exists()).toBe(
    false,
  );
  expect(section.find('[data-testid="octavo-referrals-create"]').exists()).toBe(
    false,
  );
  expect(section.text()).toContain("Trying Octavo");
});

it("does not offer a link that does not work", async () => {
  referrals.mockResolvedValue(
    answer({
      canInvite: false,
      link: { url: URL, works: false },
      friends: [{ number: 1, state: "trial", rewards: [] }],
    }),
  );
  const section = (await mountSettings()).get(SECTION);
  expect(section.text()).toContain("do not share it");
  expect(section.find('[data-testid="octavo-referrals-copy"]').exists()).toBe(
    false,
  );
});
