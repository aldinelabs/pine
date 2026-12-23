<script setup lang="ts">
import { CircleXIcon, RotateCwIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { useCommandCodeText } from "@/composables/useCommandCodeText";
import { useOctavoFailureText } from "@/composables/useOctavoFailureText";
import type { PineSessionError } from "@/shared/sessions";

const props = defineProps<{
  error: PineSessionError;
  /** Repeats the failed request; absent, the error offers no Retry. */
  retry?: () => void;
}>();

const { t } = useI18n();
const commandCodeText = useCommandCodeText();
const failureText = useOctavoFailureText();

const message = computed(() =>
  commandCodeText(failureText(props.error.message)),
);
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
