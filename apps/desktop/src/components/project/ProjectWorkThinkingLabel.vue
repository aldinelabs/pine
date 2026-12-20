<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  nextElapsedTickDelay,
  useThinkingDuration,
} from "@/composables/useThinkingDuration";

/**
 * The work block's first line while the latest step is thinking, timed as
 * the verbose transcript's thinking marker is: the running time while it
 * thinks, then how long it thought. Its own timer re-renders only this label.
 */
const props = defineProps<{
  active: boolean;
  startedAt?: number;
  durationMs?: number;
}>();
const { t } = useI18n();
const { formatDuration } = useThinkingDuration();

const now = ref(Date.now());
let timer: number | undefined;

const elapsedMs = computed(() =>
  props.startedAt === undefined
    ? undefined
    : Math.max(0, now.value - props.startedAt),
);

function stop(): void {
  if (timer === undefined) return;
  window.clearTimeout(timer);
  timer = undefined;
}
function schedule(): void {
  timer = window.setTimeout(
    () => {
      now.value = Date.now();
      schedule();
    },
    nextElapsedTickDelay(elapsedMs.value ?? 0),
  );
}
watch(
  () => props.active && props.startedAt !== undefined,
  (running) => {
    stop();
    now.value = Date.now();
    if (running) schedule();
  },
  { immediate: true },
);
onBeforeUnmount(stop);

const label = computed(() => {
  if (props.active) {
    const duration = formatDuration(elapsedMs.value);
    return duration
      ? t("project.transcript.thinkingActive", { duration })
      : t("project.transcript.workBlock.thinking");
  }
  const duration = formatDuration(props.durationMs);
  return duration
    ? t("project.transcript.thinkingComplete", { duration })
    : t("project.transcript.thinkingCompleteWithoutDuration");
});
</script>

<template>
  <span
    data-slot="work-thinking-label"
    class="shrink-0 tabular-nums"
    :class="active && 'shimmer'"
    >{{ label }}</span
  >
</template>
