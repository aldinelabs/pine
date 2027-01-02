import { defineStore } from "pinia";
import { ref } from "vue";

/** A conversation whose search a menu asked to open, until its tab does. */
export const useConversationSearchStore = defineStore(
  "conversationSearch",
  () => {
    const requestedSessionId = ref<string | null>(null);

    function request(sessionId: string): void {
      requestedSessionId.value = sessionId;
    }

    function clear(): void {
      requestedSessionId.value = null;
    }

    return { requestedSessionId, request, clear };
  },
);
