import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import type { AccountSyncApi, SyncResult } from "@/shared/accountSyncApi";

/** Runs requests to account sync and says in plain words why one failed. */
export function useSyncRequest() {
  const { t } = useI18n();
  const isBusy = ref(false);

  /** Undefined when it failed, which was then already said. */
  async function run<T extends object>(
    request: (api: AccountSyncApi) => Promise<SyncResult<T>>,
  ): Promise<({ ok: true } & T) | undefined> {
    const api = window.pine?.accountSync;
    if (!api) return undefined;
    isBusy.value = true;
    try {
      const result = await request(api).catch((): SyncResult<T> => ({
        ok: false,
        problem: "failed",
      }));
      if (result.ok) return result;
      toast.error(t(`sync.requestProblem.${result.problem}`));
      return undefined;
    } finally {
      isBusy.value = false;
    }
  }

  return { isBusy, run };
}
