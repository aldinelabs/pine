<script setup lang="ts">
import { ChevronRightIcon } from "@lucide/vue";
import { useTimeoutFn } from "@vueuse/core";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import OctavoBudgetRow from "@/components/octavo/OctavoBudgetRow.vue";
import OctavoBudgetWindowList from "@/components/octavo/OctavoBudgetWindowList.vue";
import OctavoModelBudgetList from "@/components/octavo/OctavoModelBudgetList.vue";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { usePhoneLayout } from "@/composables/usePhoneLayout";
import type {
  OctavoBudgetWindow,
  OctavoLimit,
  OctavoModelBudget,
} from "@/shared/octavo";

/**
 * A row of a popover that opens the key's separate limits beside it, as a
 * submenu does: resting the mouse on it is enough, and a tap, Enter or Space works
 * where there is no hover. It is a popover because a real submenu only works
 * inside a menu.
 */
defineProps<{
  budgets: OctavoModelBudget[];
  windows: OctavoBudgetWindow[];
  /** The key's total limit, where the row shows another instead. */
  total?: OctavoLimit;
}>();

const { t } = useI18n();
const isPhone = usePhoneLayout();
const isOpen = ref(false);
/** Opened by the mouse, so it closes with it and leaves focus alone. */
const followsMouse = ref(false);
let lastPointerType = "";

const opening = useTimeoutFn(
  () => {
    followsMouse.value = true;
    isOpen.value = true;
  },
  100,
  { immediate: false },
);
/** Long enough to cross over to the submenu. */
const closing = useTimeoutFn(() => (isOpen.value = false), 300, {
  immediate: false,
});

function handleEnter(event: PointerEvent): void {
  if (event.pointerType !== "mouse") return;
  closing.stop();
  if (!isOpen.value) opening.start();
}

function handleLeave(event: PointerEvent): void {
  if (event.pointerType !== "mouse") return;
  opening.stop();
  if (isOpen.value && followsMouse.value) closing.start();
}

function handlePress(event: PointerEvent): void {
  lastPointerType = event.pointerType;
}

/** A click on a row the mouse already opened must not close it again. */
function handleClick(event: MouseEvent): void {
  const byMouse = event.detail > 0 && lastPointerType === "mouse";
  if (byMouse && isOpen.value) event.stopPropagation();
  else if (!isOpen.value) followsMouse.value = byMouse;
}

function handleOpenChange(open: boolean): void {
  opening.stop();
  closing.stop();
  isOpen.value = open;
}

function keepFocus(event: Event): void {
  if (followsMouse.value) event.preventDefault();
}
</script>

<template>
  <Popover :open="isOpen" @update:open="handleOpenChange">
    <div
      @pointerenter="handleEnter"
      @pointerleave="handleLeave"
      @pointerdown.capture="handlePress"
      @click.capture="handleClick"
    >
      <PopoverTrigger as-child>
        <!-- Reaches the popover's own padding, like its menu-style rows. -->
        <Button
          data-testid="octavo-model-budgets-trigger"
          type="button"
          variant="ghost"
          class="hover:bg-accent hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground -mx-2.5 -my-1.5 h-auto w-[calc(100%+1.25rem)] justify-start gap-2 rounded-2xl px-[calc(--spacing(2.5)_-_1px)] py-[calc(--spacing(1.5)_-_1px)] font-normal"
        >
          <span
            class="flex min-w-0 flex-1 items-baseline justify-between gap-4"
          >
            <slot />
          </span>
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
    </div>
    <!-- A phone has no room beside the first popover. -->
    <PopoverContent
      :side="isPhone ? 'top' : 'right'"
      align="end"
      :side-offset="isPhone ? 4 : 10"
      :collision-padding="8"
      class="max-h-(--reka-popover-content-available-height) overflow-hidden p-0"
      @pointerenter="handleEnter"
      @pointerleave="handleLeave"
      @open-auto-focus="keepFocus"
      @close-auto-focus="keepFocus"
    >
      <!-- Takes focus when opened by keyboard, so arrow keys scroll it. -->
      <div
        tabindex="0"
        role="region"
        :aria-label="t('project.composer.contextUsage.octavo')"
        class="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 outline-hidden"
      >
        <OctavoBudgetRow
          v-if="total"
          data-testid="octavo-total-budget"
          :name="t('preferences.octavo.wholeKey')"
          :budget="total"
          whole-key
        />
        <OctavoBudgetWindowList v-if="windows.length > 0" :windows="windows" />
        <OctavoModelBudgetList v-if="budgets.length > 0" :budgets="budgets" />
      </div>
    </PopoverContent>
  </Popover>
</template>
