<script setup lang="ts">
import { CircleXIcon, RotateCwIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import type { PineSessionError } from "@/shared/sessions";

defineProps<{
  error: PineSessionError;
  /** Repeats the failed request; absent, the error offers no Retry. */
  retry?: () => void;
}>();

const { t } = useI18n();
</script>

<template>
  <Marker>
    <MarkerIcon>
      <CircleXIcon class="text-destructive" />
    </MarkerIcon>
    <MarkerContent class="text-destructive">
      <span class="font-medium">{{ t("project.transcript.error") }}: </span>
      <span>{{ error.message }}</span>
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
