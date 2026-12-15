<script setup lang="ts">
import type { ComponentRenderProps } from "@openuidev/vue-lang";
import { computed } from "vue";
import { cn } from "@/lib/utils";
import type { IntelligentUiProps } from "@/shared/intelligentUi";
import { IuiNodes } from "./context";
import { ALIGN, GAP, JUSTIFY, pick, ROW_IMAGES } from "./layout";

const props = defineProps<ComponentRenderProps<IntelligentUiProps<"Row">>>();

const classes = computed(() => {
  const { gap, align, justify, wrap } = props.props;
  return cn(
    "flex min-w-0 flex-row",
    ROW_IMAGES,
    pick(GAP, gap) ?? GAP.sm,
    pick(ALIGN, align) ?? ALIGN.center,
    pick(JUSTIFY, justify),
    // Buttons and badges cannot shrink: wrap them by default, and scroll a
    // row asked not to wrap, so neither runs past the message column.
    // A scrolling row keeps room for its children's rings inside its edges.
    wrap === false ? "-m-1 overflow-x-auto p-1" : "flex-wrap",
  );
});
</script>

<template>
  <div data-iui="row" :class="classes">
    <IuiNodes :value="props.props.children" />
  </div>
</template>
