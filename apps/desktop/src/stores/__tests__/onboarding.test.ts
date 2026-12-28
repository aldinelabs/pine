import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { DEVICE_ORIGIN } from "@/shared/deviceLinks";
import { ONBOARDING_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useModelsStore } from "@/stores/models";
import { useOnboardingStore } from "@/stores/onboarding";

type Catalog = ReturnType<typeof useModelsStore>["catalog"];

function catalog(
  configured: boolean,
  extra: Partial<Catalog> = {},
  withModels = true,
): Catalog {
  return {
    providers: [{ id: "openai", name: "OpenAI", configured }],
    models: withModels
      ? [{ id: "gpt", name: "GPT", providerId: "openai" }]
      : [],
    ...extra,
  } as unknown as Catalog;
}

async function load(next: Catalog): Promise<void> {
  useModelsStore().catalog = next;
  await nextTick();
}

const seen = () => localStorage.getItem(ONBOARDING_PREFERENCE_KEY);

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});

describe("who sees the first-run setup", () => {
  it("waits for the catalog, then opens for someone without a provider", async () => {
    const store = useOnboardingStore();
    await nextTick();
    expect(store.isOpen).toBe(false);
    expect(store.needsModel).toBe(false);
    await load(catalog(false));
    expect(store.isOpen).toBe(true);
    expect(store.step).toBe("model");
    expect(store.steps).toEqual(["model", "you", "work", "start"]);
    expect(store.needsModel).toBe(true);
    // Leaving Pine halfway shows it again.
    expect(seen()).toBeNull();
  });

  it("stays away in the window of another computer", async () => {
    vi.stubGlobal("location", { origin: DEVICE_ORIGIN });
    try {
      const store = useOnboardingStore();
      await load(catalog(true));
      expect(store.isOpen).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("has someone connected confirm the setup, once", async () => {
    const store = useOnboardingStore();
    await load(catalog(true));
    expect(store.isOpen).toBe(true);
    expect(store.isConfirming).toBe(true);
    expect(store.steps).toEqual(["model", "you"]);
    expect(seen()).toBeNull();
    store.close();
    expect(seen()).not.toBeNull();

    setActivePinia(createPinia());
    const later = useOnboardingStore();
    await load(catalog(false));
    expect(later.isOpen).toBe(false);
    expect(later.needsModel).toBe(true);
  });

  it("only confirms while a connected provider's models are missing", async () => {
    const store = useOnboardingStore();
    await load(catalog(true, {}, false));
    expect(store.isConfirming).toBe(true);
  });

  it("goes through every step with someone whose Octavo key is retired", async () => {
    const store = useOnboardingStore();
    await load(catalog(false, { hasRetiredOctavoKey: true }));
    expect(store.isOpen).toBe(true);
    expect(store.isConfirming).toBe(false);
  });

  it("stays open while a model gets connected", async () => {
    const store = useOnboardingStore();
    await load(catalog(false));
    await load(catalog(true));
    expect(store.isOpen).toBe(true);
    expect(store.isConfirming).toBe(false);
    expect(store.hasModel).toBe(true);
    expect(store.needsModel).toBe(false);
  });

  it("does not come back by itself once closed, but opens on request", async () => {
    useOnboardingStore();
    await load(catalog(false));
    useOnboardingStore().close();

    setActivePinia(createPinia());
    const store = useOnboardingStore();
    await load(catalog(false));
    expect(store.isOpen).toBe(false);
    await load(catalog(true));
    store.open();
    expect(store.isOpen).toBe(true);
    expect(store.isModelOnly).toBe(false);
    expect(store.isConfirming).toBe(false);
  });

  it("closes with another window's, unless it was asked for here", async () => {
    const store = useOnboardingStore();
    await load(catalog(false));
    const closeElsewhere = () =>
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: ONBOARDING_PREFERENCE_KEY,
          newValue: "seen",
        }),
      );
    closeElsewhere();
    expect(store.isOpen).toBe(false);
    store.open();
    closeElsewhere();
    expect(store.isOpen).toBe(true);
  });
});
