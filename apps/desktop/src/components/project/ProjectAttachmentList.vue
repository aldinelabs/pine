<script setup lang="ts">
import { attachmentImageUrl } from "@/lib/clientAssets";
import type { HTMLAttributes } from "vue";
import { FileIcon, FolderIcon, MessageSquareIcon, XIcon } from "@lucide/vue";
import { nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@/components/ui/attachment";
import ProjectSessionAttachmentTrigger from "@/components/project/ProjectSessionAttachmentTrigger.vue";
import { cn } from "@/lib/utils";
import { isImageAttachment, type PineAttachment } from "@/shared/attachments";

const props = withDefaults(
  defineProps<{
    attachments: readonly PineAttachment[];
    class?: HTMLAttributes["class"];
    removable?: boolean;
    surface: "composer" | "message";
  }>(),
  { removable: false },
);

const emit = defineEmits<{
  open: [attachment: PineAttachment];
  remove: [path: string];
}>();

const { t } = useI18n();
const group =
  useTemplateRef<InstanceType<typeof AttachmentGroup>>("attachment-group");

/** In the composer, what was just added is at the end and has to be seen. */
function showLast(behavior: ScrollBehavior): void {
  if (props.surface !== "composer") return;
  const list = group.value?.$el as HTMLElement | undefined;
  list?.scrollTo?.({ left: list.scrollWidth, behavior });
}

onMounted(() => showLast("instant"));
watch(
  () => props.attachments.map(({ path }) => path),
  async (paths, before) => {
    if (paths.every((path) => before.includes(path))) return;
    await nextTick();
    showLast(
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    );
  },
);

/** Paths whose preview failed to load; they fall back to the icon variant. */
const failedImagePaths = ref(new Set<string>());

function markImageFailed(path: string): void {
  failedImagePaths.value = new Set([...failedImagePaths.value, path]);
}

/**
 * Image attachments render with the official image variant; anything that
 * cannot be previewed (or failed to load) falls back to the icon variant.
 */
function isPreviewableImage(attachment: PineAttachment): boolean {
  return (
    isImageAttachment(attachment) &&
    !failedImagePaths.value.has(attachment.path)
  );
}

function formatFileSize(size: number): string {
  if (size < 1_000) return `${size} B`;
  if (size < 1_000_000) return `${(size / 1_000).toFixed(1)} KB`;
  if (size < 1_000_000_000) return `${(size / 1_000_000).toFixed(1)} MB`;
  return `${(size / 1_000_000_000).toFixed(1)} GB`;
}
</script>

<template>
  <AttachmentGroup
    ref="attachment-group"
    :class="cn('project-attachment-list items-end gap-1.5', props.class)"
    role="list"
  >
    <Attachment
      v-for="attachment in attachments"
      :key="attachment.path"
      :class="
        cn(
          'project-attachment',
          // A conversation's title needs more room than a file name.
          attachment.session ? 'max-w-64' : 'max-w-36',
          surface === 'composer' &&
            'rounded-[var(--session-composer-attachment-radius)]',
          surface === 'message' && 'hover:bg-muted/50 active:bg-muted/50',
        )
      "
      size="sm"
      :orientation="isPreviewableImage(attachment) ? 'vertical' : 'horizontal'"
      role="listitem"
    >
      <AttachmentMedia
        v-if="isPreviewableImage(attachment)"
        variant="image"
        :class="
          surface === 'message' ? 'w-full! rounded-2xl!' : 'w-full! rounded-lg!'
        "
      >
        <img
          :alt="attachment.name"
          :src="attachmentImageUrl(attachment.path)"
          loading="lazy"
          @error="markImageFailed(attachment.path)"
        />
      </AttachmentMedia>
      <AttachmentMedia v-else>
        <MessageSquareIcon v-if="attachment.kind === 'session'" />
        <FolderIcon v-else-if="attachment.kind === 'directory'" />
        <FileIcon v-else />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{{
          attachment.kind === "session" && !attachment.name
            ? t("project.composer.untitledSessionAttachment")
            : attachment.name
        }}</AttachmentTitle>
        <AttachmentDescription>
          {{
            attachment.session
              ? attachment.session.projectName ||
                t("project.composer.sessionAttachment")
              : attachment.selection
                ? (attachment.selection.label ??
                  t("project.composer.attachmentLines", {
                    startLine: attachment.selection.startLine,
                    endLine: attachment.selection.endLine,
                  }))
                : attachment.source
                  ? attachment.source.app
                  : attachment.kind === "directory"
                    ? t("project.composer.folderAttachment")
                    : attachment.extension
                      ? `${attachment.extension.toUpperCase()} · ${formatFileSize(attachment.size)}`
                      : formatFileSize(attachment.size)
          }}
        </AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions v-if="removable">
        <AttachmentAction
          type="button"
          :aria-label="
            t('project.composer.removeAttachment', { name: attachment.name })
          "
          @click="emit('remove', attachment.path)"
        >
          <XIcon />
        </AttachmentAction>
      </AttachmentActions>
      <ProjectSessionAttachmentTrigger
        v-if="surface === 'message' && attachment.session"
        :attachment="attachment"
      />
      <AttachmentTrigger
        v-else-if="surface === 'message'"
        type="button"
        class="cursor-pointer"
        :aria-label="
          t('project.composer.openAttachment', { name: attachment.name })
        "
        @click="emit('open', attachment)"
      />
    </Attachment>
  </AttachmentGroup>
</template>
