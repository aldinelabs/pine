<script setup lang="ts">
import { CircleXIcon, RotateCwIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import { parseOctavoFailure } from "@/shared/octavoErrors";
import type { PineSessionError } from "@/shared/sessions";

const props = defineProps<{
  error: PineSessionError;
  /** Repeats the failed request; absent, the error offers no Retry. */
  retry?: () => void;
}>();

const { t } = useI18n();
const { formatResetFull } = useOctavoResetFormat();

/** An Octavo error reads in the app's language, its reset in local time. */
const message = computed(() => {
  const failure = parseOctavoFailure(props.error.message);
  if (!failure) return props.error.message;
  return [
    t(`preferences.aldineAccount.requestProblem.${failure.problem}`),
    formatResetFull({ resetAt: failure.resetsAt }),
    failure.detail,
  ]
    .filter(Boolean)
    .join(" ");
});
</script>

<template>
  <Marker>
    <MarkerIcon>
      <CircleXIcon class="text-destructive" />
    </MarkerIcon>
    <MarkerContent class="text-destructive">
      <span class="font-medium">{{ t("project.transcript.error") }}: </span>
      <span>{{ message }}</span>
    </MarkerContent>
  </Marker>
  <Button
    v-if="retry"
    class="self-start"
    size="sm"
    variant="outline"
    @click="retry()"
  >
    <RotateCwIcon data-icon="inline-start" />
    {{ t("project.transcript.retry") }}
  </Button>
</template>
