import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";
import type { OctavoOffer } from "@/shared/octavo";

/**
 * What a link or hint asked to see on sale. The project view opens Settings ›
 * Octavo for it, and it stands out there until settings close.
 */
export const useOctavoOfferStore = defineStore("octavo-offer", () => {
  const shown = ref<OctavoOffer | null>(null);
  return { shown };
});

if (import.meta.hot)
  import.meta.hot.accept(acceptHMRUpdate(useOctavoOfferStore, import.meta.hot));
