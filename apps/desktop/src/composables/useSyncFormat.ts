import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@/lib/formatBytes";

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
    size,
    time: (at: number) => dates.value.format(at),
  };
}
