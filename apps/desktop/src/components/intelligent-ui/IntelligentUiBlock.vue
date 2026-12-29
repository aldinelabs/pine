<script setup lang="ts">
import {
  BuiltinActionType,
  Renderer,
  type ActionEvent,
  type ParseResult,
} from "@openuidev/vue-lang";
import { computed, inject, provide, ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import {
  INTELLIGENT_UI_FENCE_LANGUAGE,
  withLegacyRoot,
} from "@/shared/intelligentUi";
import CodeBlock from "@/components/markdown/CodeBlock.vue";
import {
  interactionMessage,
  shownChoices,
  type IntelligentUiControl,
} from "@/shared/intelligentUiMessage";
import {
  intelligentUiHostKey,
  isWebUrl,
  iuiControlsKey,
  iuiOpenUrlKey,
} from "./context";
import { readBlockState, writeBlockState } from "./blockState";
import { intelligentUiLibrary } from "./library";

const props = defineProps<{
  /** OpenUI Lang source from the fence. Grows while the reply streams. */
  code: string;
  /** True until the fence closes. */
  streaming: boolean;
  /** The transcript message the block belongs to, for keeping its state. */
  messageId?: string;
}>();

const { t, locale } = useI18n();
const host = inject(intelligentUiHostKey, undefined);

// Read once: the store owns state after mount, and a later initialState
// would reset what the user changed.
const stateKey = computed(() =>
  props.messageId && !props.streaming
    ? `${props.messageId}\n${props.code}`
    : undefined,
);
const initialState = readBlockState(stateKey.value);

function handleStateUpdate(next: Record<string, unknown>): void {
  writeBlockState(stateKey.value, next);
}

/** Blocks saved from OpenUI Lang 0.4 replies render as they did. */
const response = computed(() => withLegacyRoot(props.code));

const hasRoot = ref(false);
function handleParseResult(result: ParseResult | null): void {
  // A ternary root (`root = $tab == "a" ? a : b`) has no element until it
  // is evaluated, but still renders.
  hasRoot.value = Boolean(result?.root ?? result?.rootExpression);
}
/** Show the source instead of an empty block when nothing renders. */
const showSource = computed(() => !props.streaming && !hasRoot.value);

const pendingUrl = ref<string>();

const controls = new Map<string, () => IntelligentUiControl>();
provide(iuiControlsKey, controls);

function handleAction(event: ActionEvent): void {
  if (event.type === BuiltinActionType.ContinueConversation) {
    const state = event.formState ?? {};
    const message = interactionMessage(event.humanFriendlyMessage, state, {
      context: event.params?.context,
      shown: shownChoices(
        [...controls.values()].map((control) => control()),
        state,
        locale.value,
      ),
    });
    if (!message) return;
    if (!host) {
      toast.error(t("intelligentUi.sendUnavailable"));
      return;
    }
    host.send(message);
  } else if (event.type === BuiltinActionType.OpenUrl) {
    const url: unknown = event.params?.url;
    if (isWebUrl(url)) pendingUrl.value = url;
  }
}

// Link components ask through the same confirmation as @OpenUrl.
provide(iuiOpenUrlKey, (url) => {
  pendingUrl.value = url;
});

async function openPendingUrl(): Promise<void> {
  const url = pendingUrl.value;
  pendingUrl.value = undefined;
  if (!url) return;
  try {
    await window.pine.openExternalUrl(url);
  } catch {
    toast.error(t("markdown.externalLinkOpenFailed"));
  }
}
</script>

<template>
  <CodeBlock
    v-if="showSource"
    :node="{
      type: 'code_block',
      language: INTELLIGENT_UI_FENCE_LANGUAGE,
      code: props.code,
    }"
  />
  <!-- Stays mounted while hidden: the Renderer is what reports a root. -->
  <div
    v-show="!showSource"
    data-slot="intelligent-ui-block"
    class="intelligent-ui-block my-6 min-w-0 font-sans text-sm first:mt-0 last:mb-0"
  >
    <Renderer
      :response="response"
      :library="intelligentUiLibrary"
      :is-streaming="props.streaming"
      :initial-state="initialState"
      :on-action="handleAction"
      :on-state-update="handleStateUpdate"
      :on-parse-result="handleParseResult"
    />
  </div>
  <AlertDialog
    :open="pendingUrl !== undefined"
    @update:open="(open: boolean) => !open && (pendingUrl = undefined)"
  >
    <AlertDialogContent class="sm:max-w-lg">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("markdown.externalLinkTitle") }}
        </AlertDialogTitle>
        <AlertDialogDescription as="div">
          <span>{{ t("markdown.externalLinkDescription") }}</span>
          <DialogScrollArea class="mt-2 max-h-32" edge-inset="0rem">
            <code
              class="block break-all rounded-md bg-muted px-3 py-2 text-xs"
              >{{ pendingUrl }}</code
            >
          </DialogScrollArea>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <Button @click="openPendingUrl">
          {{ t("markdown.openExternalLink") }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<style scoped>
/* Blocks sit in the reading column; keep its spacing off the UI chrome. */
.intelligent-ui-block :deep(:is(h3, h4, h5, p, ul, ol)) {
  margin: 0;
}
</style>
