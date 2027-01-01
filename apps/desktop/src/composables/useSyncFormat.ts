import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@/lib/formatBytes";
import type { ProjectSyncStatus } from "@/shared/accountSync";

/** Times, sizes and counts as the sync pages write them. */
export function useSyncFormat() {
  const { t, locale } = useI18n();
  const dates = computed(
    () =>
      new Intl.DateTimeFormat(locale.value, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
  );
  const size = (bytes: number) => formatBytes(bytes, locale.value);
  return {
    amount: (files: number, bytes: number) =>
      t("sync.project.amount", {
        count: files.toLocaleString(locale.value),
        size: size(bytes),
      }),
    phase: ({ phase, message }: ProjectSyncStatus) =>
      message === "new-key-here"
        ? t("sync.phase.newKeyHere")
        : message === "new-key-elsewhere"
          ? t("sync.phase.newKeyElsewhere")
          : message === "needs-plan"
            ? t("sync.problem.needs-plan")
            : t(`sync.phase.${phase}`),
    size,
    time: (at: number) => dates.value.format(at),
  };
}
