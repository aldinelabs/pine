<script setup lang="ts">
import FirstUseHint from "@/components/help/FirstUseHint.vue";
import type { PineAttachment } from "@/shared/attachments";
import { SendHorizontalIcon, Undo2Icon } from "@lucide/vue";
import { computed, inject } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { parseAttachmentMessage } from "@/shared/attachments";
import { parseChoicesMessage } from "@/shared/choices";
import { parseQuoteMessage } from "@/shared/quotes";
import { matchQueue } from "@/lib/matchQueue";
import { readAssistantMessage } from "@/shared/assistant";
import { assistantViewKey } from "@/components/assistant/context";
import AssistantMessageSource from "@/components/assistant/AssistantMessageSource.vue";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import ProjectAttachmentList from "./ProjectAttachmentList.vue";
import ProjectChoiceList from "./ProjectChoiceList.vue";
import ProjectQuoteList from "./ProjectQuoteList.vue";

const props = defineProps<{
  steeringMessages: readonly string[];
}>();
const emit = defineEmits<{
  withdrawSteering: [message: string];
  sendSteeringNow: [message: string];
}>();
const { t } = useI18n();

/**
 * In the Orchestrator's chat a staged message reads like the user's sent
 * ones: where it was written above it, without the WeChat mark, in the same
 * bubble, dashed while it waits.
 */
const inAssistant = inject(assistantViewKey, false);
/** A staged message keeps its element while others come and go around it. */
let lastKey = 0;
const keyedMessages = computed<{ message: string; key: number }[]>((previous) =>
  matchQueue(previous ?? [], props.steeringMessages).map(
    (item, index) =>
      item ?? { message: props.steeringMessages[index], key: ++lastKey },
  ),
);
const stagedSteeringMessages = computed(() =>
  keyedMessages.value.map(({ message, key }) => {
    const parsed = parseAttachmentMessage(message);
    const quoted = parseQuoteMessage(parsed.prompt);
    const { choices, prompt } = parseChoicesMessage(quoted.prompt);
    const read = inAssistant ? readAssistantMessage(prompt) : undefined;
    return {
      key,
      message,
      attachments: parsed.attachments,
      quotes: quoted.quotes,
      choices: choices?.shown ?? [],
      prompt: read?.text ?? prompt,
      source: read ? (read.fromWeChat ? "wechat" : "desktop") : undefined,
    } as const;
  }),
);

async function openAttachment(attachment: PineAttachment): Promise<void> {
  try {
    const result = await window.pine.openAttachment({ path: attachment.path });
    if (!result.opened) throw new Error(result.error);
  } catch {
    toast.error(t("project.composer.attachmentOpenFailed"));
  }
}
</script>

<template>
  <!-- The transcript tail cancels the gap above it (-mt-8), so the staged
       messages restore it with their own top margin, as the status row does
       with its padding. -->
  <div
    v-if="props.steeringMessages.length > 0"
    data-slot="staged-steering-messages"
    class="scroll-fade-y no-scrollbar pointer-events-auto mt-8 flex max-h-64 flex-col items-end gap-2 overflow-y-auto contain-scroll"
  >
    <div
      v-for="steeringMessage in stagedSteeringMessages"
      :key="steeringMessage.key"
      data-slot="staged-steering-message"
      class="flex w-full min-w-0 flex-col items-end gap-1"
    >
      <div
        data-steering-content
        class="flex w-full min-w-0 flex-col items-end gap-1.5 wrap-break-word"
      >
        <AssistantMessageSource
          v-if="steeringMessage.source"
          :source="steeringMessage.source"
        />
        <ProjectAttachmentList
          v-if="steeringMessage.attachments.length > 0"
          class="max-w-[80%] py-0"
          :attachments="steeringMessage.attachments"
          surface="message"
          @open="openAttachment"
        />
        <ProjectQuoteList
          v-if="steeringMessage.quotes.length > 0"
          class="max-w-[80%] py-0"
          :quotes="steeringMessage.quotes"
          surface="message"
        />
        <ProjectChoiceList
          v-if="steeringMessage.choices.length > 0"
          class="max-w-[80%]"
          :choices="steeringMessage.choices"
        />
        <Bubble
          v-if="steeringMessage.prompt"
          align="end"
          :variant="inAssistant ? 'default' : 'outline'"
        >
          <BubbleContent
            :class="
              inAssistant
                ? 'border-dashed border-primary-foreground/40'
                : 'border-dashed'
            "
          >
            <ScrollArea
              class="-me-3.5 [&>[data-slot=scroll-area-viewport]]:max-h-80 [&>[data-slot=scroll-area-viewport]]:scroll-fade-y"
            >
              <div class="pe-3.5 whitespace-pre-wrap">
                {{ steeringMessage.prompt }}
              </div>
            </ScrollArea>
          </BubbleContent>
        </Bubble>
      </div>
      <div
        data-slot="staged-steering-actions"
        class="flex max-w-full flex-wrap items-center justify-end gap-1"
      >
        <Button
          type="button"
          size="sm"
          variant="ghost"
          :aria-label="t('project.composer.withdrawSteering')"
          @click="emit('withdrawSteering', steeringMessage.message)"
        >
          <Undo2Icon />
          {{ t("project.composer.withdrawSteeringLabel") }}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          :aria-label="t('project.composer.sendSteeringNow')"
          @click="emit('sendSteeringNow', steeringMessage.message)"
        >
          <SendHorizontalIcon />
          {{ t("project.composer.sendSteeringNowLabel") }}
        </Button>
      </div>
    </div>
    <!-- Below the staged messages, while any are waiting. -->
    <FirstUseHint
      id="steering"
      class="w-full shrink-0"
      :text="t('help.hints.steering')"
      :guide="{ topic: 'steer-stop' }"
    />
  </div>
</template>
