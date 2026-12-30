<script setup lang="ts">
import type { ElementNode } from "@openuidev/lang-core";
import type { ComponentRenderProps } from "@openuidev/vue-lang";
import { computed, useTemplateRef } from "vue";
import { FieldGroup } from "@/components/ui/field";
import { useOptionalMessageScrollerContext } from "@/components/ui/message-scroller/useMessageScroller";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { IntelligentUiProps } from "@/shared/intelligentUi";
import { IuiNodes } from "./context";

const props = defineProps<ComponentRenderProps<IntelligentUiProps<"Tabs">>>();

/** Tab panels are read here; a Tab outside Tabs renders nothing. */
const tabs = computed(() =>
  (props.props.tabs ?? []).flatMap((tab: unknown, index: number) => {
    const element = tab as ElementNode | null;
    if (element?.type !== "element" || element.typeName !== "Tab") return [];
    const tabProps = element.props as IntelligentUiProps<"Tab">;
    return [
      {
        value: String(index),
        label: tabProps.label,
        children: tabProps.children,
      },
    ];
  }),
);

const scroller = useOptionalMessageScrollerContext();
const root = useTemplateRef<{ $el: HTMLElement }>("root");

/** Panels differ in height; the tab that was chosen stays where it is. */
function holdPlace(): void {
  const element = root.value?.$el;
  if (element instanceof HTMLElement)
    scroller?.holdElementTop(element, { keepRoom: true });
}
</script>

<template>
  <Tabs
    v-if="tabs.length > 0"
    ref="root"
    data-iui="tabs"
    default-value="0"
    @update:model-value="holdPlace"
  >
    <TabsList class="max-w-full justify-start overflow-x-auto">
      <TabsTrigger v-for="tab in tabs" :key="tab.value" :value="tab.value">
        {{ tab.label }}
      </TabsTrigger>
    </TabsList>
    <TabsContent v-for="tab in tabs" :key="tab.value" :value="tab.value">
      <FieldGroup class="gap-5">
        <IuiNodes :value="tab.children" />
      </FieldGroup>
    </TabsContent>
  </Tabs>
</template>
