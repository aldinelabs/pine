<script setup lang="ts">
import { CircleXIcon, RotateCwIcon, WifiSyncIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { useCommandCodeText } from "@/composables/useCommandCodeText";
import { useOctavoFailureText } from "@/composables/useOctavoFailureText";
import { isNetworkError, networkErrorDetail } from "@/lib/networkErrors";
import type { PineSessionError } from "@/shared/sessions";

const props = defineProps<{
  error: PineSessionError;
  /** Repeats the failed request; absent, the error offers no Retry. */
  retry?: () => void;
}>();

const { t } = useI18n();
const commandCodeText = useCommandCodeText();
const failureText = useOctavoFailureText();

/** Known errors in the app's language, also once retries ran out; others as written. */
const message = computed(() => {
  const { detail } = networkErrorDetail(props.error.message);
  const text = commandCodeText(failureText(detail));
  return text === detail ? props.error.message : text;
});

const isNetwork = computed(() => isNetworkError(props.error.message));

const retryingText = computed(() => {
  const { attempt, maxAttempts } = props.error.retrying ?? {};
  const kind = isNetwork.value ? "networkError" : "busyError";
  return attempt !== undefined && maxAttempts !== undefined
    ? t(`project.transcript.${kind}.retryingCount`, {
        attempt,
        max: maxAttempts,
      })
    : t(`project.transcript.${kind}.retrying`);
});

/** The connection stayed broken: what to do, then the words to report. */
const networkFailure = computed(() => {
  if (!isNetwork.value) return undefined;
  const { detail, retries } = networkErrorDetail(props.error.message);
  return {
    text: retries
      ? t("project.transcript.networkError.failedAfterRetries", { retries })
      : t("project.transcript.networkError.failed"),
    detail,
  };
});
</script>

<template>
  <Marker v-if="error.retrying" role="status" aria-live="polite">
    <MarkerIcon>
      <WifiSyncIcon v-if="isNetwork" />
      <RotateCwIcon v-else />
    </MarkerIcon>
    <MarkerContent class="shimmer">{{ retryingText }}</MarkerContent>
  </Marker>
  <Marker v-else>
    <MarkerIcon>
      <CircleXIcon class="text-destructive" />
    </MarkerIcon>
    <MarkerContent v-if="networkFailure" class="flex flex-col">
      <span class="text-destructive">{{ networkFailure.text }}</span>
      <span class="text-xs">{{ networkFailure.detail }}</span>
    </MarkerContent>
    <MarkerContent v-else class="text-destructive">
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
