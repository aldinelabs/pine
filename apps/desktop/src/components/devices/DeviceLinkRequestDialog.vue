<script setup lang="ts">
import { useDocumentVisibility } from "@vueuse/core";
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { DeviceLinkRequest } from "@/shared/deviceLinks";
import { useDeviceLinksStore } from "@/stores/deviceLinks";

/**
 * Another device of the account asks to use this Pine. Every window and
 * browser asks, and the first answer counts, so it goes away by itself.
 */
const { t } = useI18n();
const store = useDeviceLinksStore();
/** Kept while the dialog closes, so that its text does not go first. */
const shown = ref<DeviceLinkRequest>();
const isAnswering = ref(false);

watch(
  () => store.request,
  (request) => {
    if (request) shown.value = request;
  },
  { immediate: true },
);

// A browser that slept or lost its connection missed what changed meanwhile.
const visibility = useDocumentVisibility();
watch(
  visibility,
  (state) => {
    if (state === "visible") void store.connect();
  },
  { immediate: true },
);

async function answer(allow: boolean): Promise<void> {
  const { request } = store;
  if (!request || isAnswering.value) return;
  isAnswering.value = true;
  try {
    await store.answer(request.id, allow);
  } catch (error) {
    handleError(error, {
      id: "device-links.answer",
      title: t("deviceLinks.errors.answer"),
    });
  } finally {
    isAnswering.value = false;
  }
}
</script>

<template>
  <!-- Only an answer closes it: a stray Escape must not decide. -->
  <AlertDialog :open="store.request !== undefined">
    <AlertDialogContent v-if="shown" data-testid="device-link-request">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("deviceLinks.request.title", { name: shown.name }) }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("deviceLinks.request.description") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <p
        class="text-center font-mono text-3xl font-semibold tracking-widest select-text"
        data-testid="device-link-code"
      >
        {{ shown.code.slice(0, 3) }} {{ shown.code.slice(3) }}
      </p>
      <AlertDialogFooter>
        <Button
          type="button"
          variant="outline"
          :disabled="isAnswering"
          data-testid="device-link-deny"
          @click="answer(false)"
        >
          {{ t("deviceLinks.request.deny") }}
        </Button>
        <Button
          type="button"
          :disabled="isAnswering"
          data-testid="device-link-allow"
          @click="answer(true)"
        >
          {{ t("deviceLinks.request.allow") }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
