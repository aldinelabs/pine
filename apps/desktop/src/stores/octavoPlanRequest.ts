import type { OctavoPaidPlan } from "@pine/tessera-client";
import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

/**
 * The plan a link in a reply asked for. The project view opens Settings ›
 * Octavo for it, and the plan's card there stands out until settings close.
 */
export const useOctavoPlanRequestStore = defineStore(
  "octavo-plan-request",
  () => {
    const plan = ref<OctavoPaidPlan | null>(null);
    return { plan };
  },
);

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useOctavoPlanRequestStore, import.meta.hot),
  );
