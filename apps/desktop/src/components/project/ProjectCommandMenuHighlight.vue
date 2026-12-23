<script setup lang="ts">
import { injectListboxRootContext } from "reka-ui";
import { nextTick, onBeforeUnmount, watch } from "vue";

/**
 * Drives a Command list's highlight from a text box outside it, where
 * CommandInput would have to be the text box itself. Renders nothing.
 */
const props = defineProps<{
  listId: string;
  /** The highlight goes back to the start when this changes. */
  signature: string;
}>();
const emit = defineEmits<{ highlight: [id: string | undefined] }>();

const listbox = injectListboxRootContext();
// The caret stays in the text box: highlighting moves no focus.
listbox.focusable.value = false;

watch(
  () => props.signature,
  async () => {
    await nextTick();
    const list = document.getElementById(props.listId);
    const first =
      list?.querySelector<HTMLElement>('[data-state="checked"]') ??
      list?.querySelector<HTMLElement>("[data-value]:not([data-disabled])");
    listbox.highlightedElement.value = null;
    if (first) listbox.changeHighlight(first, true, false);
  },
);

watch(
  listbox.highlightedElement,
  (element, previous) => {
    // The pointer leaving the list clears the highlight, but Enter still
    // needs one.
    if (!element && previous?.isConnected) {
      listbox.changeHighlight(previous, false, false);
      return;
    }
    emit("highlight", element?.id);
  },
  { flush: "post" },
);
onBeforeUnmount(() => emit("highlight", undefined));

defineExpose({
  navigate: (event: KeyboardEvent) => listbox.onKeydownNavigation(event),
  value: () => {
    const element = listbox.highlightedElement.value;
    return element?.isConnected ? element.dataset.value : undefined;
  },
});
</script>

<template><slot /></template>
