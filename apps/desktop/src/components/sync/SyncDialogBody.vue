<script lang="ts">
import type { InjectionKey } from "vue";
import type { CarriedSize } from "@/composables/useHeightGlide";

/** Provided by a dialog whose body is replaced while it is open. */
export const SYNC_BODY_SIZE: InjectionKey<CarriedSize> =
  Symbol("sync-body-size");
</script>

<script setup lang="ts">
import { inject, useTemplateRef } from "vue";
import { useHeightGlide } from "@/composables/useHeightGlide";

/**
 * A sync dialog's body: as high as what it says, up to the height where its
 * list scrolls, and gliding there as things appear or go.
 */
const box = useTemplateRef<HTMLElement>("box");
const content = useTemplateRef<HTMLElement>("content");
useHeightGlide(box, content, "height", inject(SYNC_BODY_SIZE, undefined));
</script>

<template>
  <!-- Reaches into the dialog's padding, where the list's scrollbar is. -->
  <div ref="box" class="-me-5 min-w-0 pe-5" data-testid="sync-dialog-body">
    <div ref="content" class="flex max-h-96 min-h-0 flex-col gap-5">
      <slot />
    </div>
  </div>
</template>
