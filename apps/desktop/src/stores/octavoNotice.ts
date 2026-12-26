import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, onScopeDispose, ref } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import type { OctavoNotice } from "@/shared/aldineAccount";
import { OCTAVO_NOTICE_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";

function readDismissed(): string | null {
  try {
    return preferenceStorage.getItem(OCTAVO_NOTICE_PREFERENCE_KEY);
  } catch {
    return null;
  }
}

/** The words of a notice in the closest language it has. */
export function noticeText(
  texts: Record<string, string>,
  locale: string,
): string {
  return (
    texts[locale] ??
    (locale === "zh-TW" ? texts["zh-CN"] : undefined) ??
    texts["en-US"] ??
    ""
  );
}

/** What Octavo says about itself, such as maintenance, until it is closed. */
export const useOctavoNoticeStore = defineStore("octavoNotice", () => {
  const account = useAldineAccountStore();
  const dismissed = ref(readDismissed());
  // Closed in one window, it goes in all of them.
  onScopeDispose(
    subscribePreference(OCTAVO_NOTICE_PREFERENCE_KEY, (id) => {
      dismissed.value = id;
    }),
  );
  const open = (type: OctavoNotice["type"]) =>
    computed(() => {
      const notice = account.status?.notice;
      return notice?.type === type && notice.id !== dismissed.value
        ? notice
        : undefined;
    });

  function dismiss(id: string): void {
    dismissed.value = id;
    try {
      preferenceStorage.setItem(OCTAVO_NOTICE_PREFERENCE_KEY, id);
    } catch {
      // Closed for this window when storage is unavailable.
    }
  }

  return { banner: open("banner"), dialog: open("dialog"), dismiss };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useOctavoNoticeStore, import.meta.hot),
  );
