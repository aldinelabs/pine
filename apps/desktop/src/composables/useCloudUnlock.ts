import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";

/** Lets Pine Cloud open a private account, and says why if it cannot. */
export function useCloudUnlock() {
  const { t } = useI18n();
  const store = useDeviceConversationsStore();
  const isUnlocking = ref(false);

  async function unlock(): Promise<boolean> {
    if (isUnlocking.value) return false;
    isUnlocking.value = true;
    try {
      const result = await store.unlockCloud();
      if (result.ok) return true;
      toast.error(t("environments.unlock.failed"), {
        description:
          result.problem === "offline"
            ? t("environments.problems.cloud-offline")
            : t(`sync.requestProblem.${result.problem}`),
      });
      return false;
    } finally {
      isUnlocking.value = false;
    }
  }

  return { isUnlocking, unlock };
}
