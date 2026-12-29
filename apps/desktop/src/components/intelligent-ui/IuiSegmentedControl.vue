<script setup lang="ts">
import { useIsStreaming, type ComponentRenderProps } from "@openuidev/vue-lang";
import { computed } from "vue";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { IntelligentUiProps } from "@/shared/intelligentUi";
import { useBoundValue, useControl } from "./context";
import { TOGGLE_SELECTION_CLASS } from "./selection";

const props =
  defineProps<ComponentRenderProps<IntelligentUiProps<"SegmentedControl">>>();
const isStreaming = useIsStreaming();
const bound = useBoundValue<string | null>(() => props.props.value);
useControl("SegmentedControl", () => props.props);
const model = computed({
  get: () => bound.value ?? undefined,
  // A single toggle group clears on re-click; keep one option selected.
  set: (value: unknown) => {
    if (typeof value === "string" && value) bound.value = value;
  },
});
</script>

<template>
  <ToggleGroup
    v-model="model"
    data-iui="segmented-control"
    type="single"
    variant="outline"
    size="sm"
    :spacing="2"
    class="w-fit max-w-full overflow-x-auto"
    :disabled="isStreaming"
  >
    <ToggleGroupItem
      v-for="option in props.props.options ?? []"
      :key="option"
      :value="option"
      :class="TOGGLE_SELECTION_CLASS"
    >
      {{ option }}
    </ToggleGroupItem>
  </ToggleGroup>
</template>
