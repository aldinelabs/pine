<script setup lang="ts">
import { computed } from "vue";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEnvironments } from "@/composables/useEnvironments";
import type { DeviceFrameRect } from "@/shared/deviceFrame";
import type { WorkEnvironment } from "@/shared/sessionMoves";
import {
  useContentTabsStore,
  type DeviceContentTab,
} from "@/stores/contentTabs";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";
import ComposerEnvironmentItems from "./ComposerEnvironmentItems.vue";
import MoveEndsTasksDialog from "./MoveEndsTasksDialog.vue";

/**
 * Where a conversation shown from another device works. This window has the
 * menu, over the button in the frame, since "this device" is the one the
 * person sits at. The approval mode is that device's, and stays in the frame.
 */
const props = defineProps<{
  tab: DeviceContentTab;
  anchor: DeviceFrameRect;
  neverAsks: boolean;
}>();
/** The menu is gone, and the frame may have the focus again. */
const emit = defineEmits<{ closed: [] }>();
const open = defineModel<boolean>("open", { default: false });

const contentTabs = useContentTabsStore();
const store = useDeviceConversationsStore();
const frame = computed(() => store.frames.get(props.tab.id));

function goOn(environment: WorkEnvironment): void {
  const { id, name, kind } = environment;
  if (environment.isThisDevice) contentTabs.returnDraft(props.tab.id);
  else contentTabs.sendDraftTo(props.tab.id, { id, name, kind });
}

const environments = useEnvironments({
  onDevice: () => props.tab.device.id,
  projectId: () =>
    props.tab.sessionId
      ? (props.tab.deviceProjectId ?? props.tab.projectId)
      : props.tab.projectId,
  sessionId: () => props.tab.sessionId,
  isOpen: () => open.value,
  isRunning: () => frame.value?.status !== "idle",
  isAvailable: () => true,
  neverAsks: () => props.neverAsks,
  // The frame says whether its draft is empty, not what is in it.
  isDraftHeld: () => frame.value?.isDraftEmpty === false,
  startOn: goOn,
  // This device's own list tells of a conversation that comes here.
  onMoved: ({ id, name, kind, isThisDevice }) => {
    const { sessionId, label } = props.tab;
    if (isThisDevice || !sessionId) return;
    contentTabs.openOnDevice(
      { id, name, kind },
      { sessionId, label },
      { inTabId: props.tab.id },
    );
  },
});
const { asksAboutTasks } = environments;

function onClosed(): void {
  if (!asksAboutTasks.value) emit("closed");
}
</script>

<template>
  <DropdownMenu v-model:open="open">
    <DropdownMenuTrigger as-child>
      <span
        aria-hidden="true"
        class="pointer-events-none fixed"
        :style="{
          left: `${anchor.x}px`,
          top: `${anchor.y}px`,
          width: `${anchor.width}px`,
          height: `${anchor.height}px`,
        }"
      />
    </DropdownMenuTrigger>
    <DropdownMenuContent
      side="top"
      align="start"
      class="w-72"
      @close-auto-focus.prevent="onClosed"
    >
      <ComposerEnvironmentItems
        :environments="environments"
        :is-draft="!tab.sessionId"
      />
    </DropdownMenuContent>
  </DropdownMenu>
  <MoveEndsTasksDialog
    v-model:open="asksAboutTasks"
    @confirm="environments.confirmMove"
  />
</template>
