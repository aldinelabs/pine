<script setup lang="ts">
import {
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileWarning,
  MessageSquareTextIcon,
} from "@lucide/vue";
import { computed, onBeforeUnmount, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  canAnnotateInTab,
  previewRendererKey,
  resolvePreviewRenderer,
  type PreviewRendererCapabilities,
} from "@/components/project/file-preview/previewRenderer";
import { previewRenderers } from "@/components/project/file-preview/previewRenderers";
import { useOpenFileTarget } from "@/composables/useOpenFileTarget";
import { changedLineRanges } from "@/lib/changedLines";
import { isWebClient } from "@/lib/clientRuntime";
import { fileLanguage } from "@/lib/fileLanguage";
import { fileName as baseName, fileTargetPath } from "@/lib/filePreviewTarget";
import type {
  FileLineRange,
  FilePreviewChangedEvent,
  FilePreviewTarget,
  ProjectFilePreview,
} from "@/shared/projectFiles";
import { artifactKey } from "@/shared/artifacts";
import { useAppearanceStore } from "@/stores/appearance";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";
import { useWorkbenchStore } from "@/stores/workbench";
import { useArtifactVersionStore } from "@/stores/artifactVersions";
import { useWorkbenchArtifactVersions } from "@/composables/useWorkbenchArtifactVersions";
import ArtifactVersionBar from "@/components/artifact-versions/ArtifactVersionBar.vue";
import ArtifactVersionDiff from "@/components/artifact-versions/ArtifactVersionDiff.vue";

/**
 * A compact variant of the file preview: the rendered view at its natural
 * size, without zoom or selection, over a bar with the file's actions. The
 * card's "Open in tab" switches to the full previewer.
 */
const emit = defineEmits<{
  /** The file changed on disk. */
  contentChanged: [];
  /** Comment on the file, which its tab does. */
  annotate: [];
}>();
const { t } = useI18n();
const workbench = useWorkbenchStore();
const contentTabs = useContentTabsStore();
const sessionStore = useSessionStore();
const projectStore = useProjectStore();
const appearance = useAppearanceStore();

const current = computed(() => workbench.activeLayout.preview);
const versions = useArtifactVersionStore();
const {
  key: versionViewKey,
  source: versionSource,
  submissions: versionSubmissions,
  view: versionView,
} = useWorkbenchArtifactVersions();
watch(
  [versionViewKey, versionSource],
  ([key, source]) => {
    if (key) versions.bind(key, source);
  },
  { immediate: true },
);
// The agent submitted the file again: its new version joins the history.
watch(versionSubmissions, () => {
  if (versionViewKey.value) void versions.refresh(versionViewKey.value);
});
// Another file, or the same one picked again, shows as it is now.
watch(current, () => {
  if (versionViewKey.value) versions.showCurrent(versionViewKey.value);
});
/** A kept version is shown, and its copy is still being written out. */
const versionLoading = computed(
  () => !!versionView.value?.viewing && !versionView.value.target,
);
/**
 * A plain copy of the stored target, or of the kept version shown in its
 * place: the stores' reactive proxies cannot cross Electron's IPC, which
 * structured-clones every argument.
 */
const target = computed<FilePreviewTarget | null>(() => {
  const view = versionView.value;
  const stored = view?.viewing ? view.target : current.value?.target;
  if (!stored) return null;
  return stored.source === "project"
    ? {
        source: "project",
        projectId: stored.projectId,
        folderId: stored.folderId,
        relativePath: stored.relativePath,
      }
    : { source: "presented", path: stored.path };
});
const filePath = computed(() =>
  target.value ? fileTargetPath(target.value) : "",
);
const fileName = computed(() => baseName(filePath.value));
const previewKey = computed(() => JSON.stringify(target.value));
const preview = ref<ProjectFilePreview>();
const failed = ref(false);
const revision = ref(0);
/** Lines the file gained when it last changed on disk. */
const changedLines = ref<FileLineRange[]>();
/** Line targets refer to the source, so a located text file shows as source. */
const reveal = computed(() =>
  preview.value?.kind === "text" ? current.value?.reveal : undefined,
);
const mode = computed(() => (reveal.value ? "code" : "rendered"));
const renderer = computed(() => {
  const value = preview.value;
  return value && value.kind !== "unsupported"
    ? resolvePreviewRenderer(previewRenderers, {
        preview: value,
        filePath: filePath.value,
        mode: mode.value,
      })
    : undefined;
});

/** Controls the renderer offered once its content loaded. */
const loadedCapabilities = ref<Partial<PreviewRendererCapabilities>>({});
const capabilities = computed<Partial<PreviewRendererCapabilities>>(() => {
  const value = preview.value;
  if (!renderer.value || !value || value.kind === "unsupported") return {};
  return {
    ...renderer.value.capabilities({
      preview: value,
      filePath: filePath.value,
      mode: mode.value,
    }),
    ...loadedCapabilities.value,
  };
});
/** Pages invert as the full previewer starts them, so both look the same. */
const inverted = computed(
  () => Boolean(capabilities.value.invert) && appearance.invertsDocuments,
);

const isWeb = isWebClient();
const openWithDefaultApplication = useOpenFileTarget();
/** Cut short in a narrow card, so the button's title repeats it. */
const openLabel = computed(() =>
  t(isWeb ? "common.downloadFile" : "project.preview.openDefault"),
);
/** A kept version is a read-only copy, with its own actions in its bar. */
const showActions = computed(
  () => Boolean(target.value) && !versionView.value?.viewing,
);
/** Comments are for project files, in formats the full previewer takes them. */
const canAnnotate = computed(
  () =>
    target.value?.source === "project" &&
    !failed.value &&
    canAnnotateInTab(capabilities.value),
);

function projectIdOfSession(): string {
  const sessionId = sessionStore.activeSession?.id;
  return (
    (sessionId ? sessionStore.projectOf(sessionId) : undefined) ??
    projectStore.currentProjectId
  );
}

function read(value: FilePreviewTarget): Promise<ProjectFilePreview> {
  return value.source === "project"
    ? window.pine.readProjectFilePreview({
        projectId: value.projectId,
        folderId: value.folderId,
        relativePath: value.relativePath,
      })
    : window.pine.readPresentedFilePreview({ path: value.path });
}

/**
 * A presented file's read grant lasts for the window's lifetime only, so a
 * preview restored after a restart resolves its tool call again.
 */
async function regrant(): Promise<boolean> {
  const toolCallId = current.value?.toolCallId;
  const artifactPath = current.value?.artifactPath;
  const sessionId = sessionStore.activeSession?.id;
  if (
    target.value?.source !== "presented" ||
    !toolCallId ||
    !sessionId ||
    versionView.value?.viewing
  )
    return false;
  const next = await window.pine
    .reopenPresentedToolFile({
      projectId: projectIdOfSession(),
      sessionId,
      toolCallId,
      ...(artifactPath ? { path: artifactPath } : {}),
    })
    .catch(() => null);
  if (!next) return false;
  contentTabs.rememberPresentedTarget(
    artifactKey(toolCallId, artifactPath),
    next,
  );
  if (JSON.stringify(next) === previewKey.value) return true;
  workbench.preview({
    ...current.value,
    target: next,
    toolCallId,
    ...(artifactPath ? { artifactPath } : {}),
  });
  return false;
}

/**
 * Marks a change on disk: the card pulses, and a source on screen also tints
 * the lines the file gained.
 */
function showChange(
  before: ProjectFilePreview | undefined,
  after: ProjectFilePreview,
): void {
  if (!before) return;
  if (before.kind === "text" && after.kind === "text") {
    if (before.text === after.text) return;
    const showsSource =
      renderer.value?.id === "text" &&
      (mode.value === "code" || fileLanguage(filePath.value) !== "markdown");
    const ranges = changedLineRanges(before.text, after.text);
    if (showsSource && ranges.length) changedLines.value = ranges;
  } else if (
    before.kind === after.kind &&
    before.size === after.size &&
    before.modifiedAt === after.modifiedAt
  )
    return;
  emit("contentChanged");
}

const watchId = useId();
const unsubscribe = window.pine.onFilePreviewChanged?.(
  (event: FilePreviewChangedEvent) => {
    if (event.watchId === watchId) revision.value += 1;
  },
);
onBeforeUnmount(() => {
  unsubscribe?.();
  void window.pine
    .setWatchedFilePreview?.({ watchId, target: null })
    .catch(() => {});
});

watch(
  () => [previewKey.value, revision.value] as const,
  async ([key], previous, onCleanup) => {
    let active = true;
    onCleanup(() => {
      active = false;
    });
    const value = target.value;
    const reloaded = key === previous?.[0];
    if (!reloaded) {
      preview.value = undefined;
      loadedCapabilities.value = {};
      changedLines.value = undefined;
    }
    failed.value = false;
    if (!value) return;
    // Watching for changes is best effort; it must never block the read.
    if (key !== previous?.[0]) {
      try {
        void window.pine
          .setWatchedFilePreview?.({ watchId, target: value })
          .catch(() => {});
      } catch {
        // A file that cannot be watched still previews once.
      }
    }
    try {
      const result = await read(value).catch(async (error: unknown) => {
        if (await regrant()) return read(value);
        throw error;
      });
      if (!active) return;
      // A new URL keeps the renderer from reading cached bytes.
      if (reloaded && "url" in result && result.url) {
        const url = new URL(result.url);
        url.searchParams.set("revision", String(revision.value));
        result.url = url.href;
      }
      if (reloaded) showChange(preview.value, result);
      preview.value = result;
    } catch {
      if (active) failed.value = true;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div
    data-testid="workbench-preview"
    data-slot="workbench-preview"
    class="flex h-full min-h-0 flex-col"
  >
    <ArtifactVersionBar
      v-if="versionViewKey"
      :view-key="versionViewKey"
      :name="fileName"
      compact
    />
    <ArtifactVersionDiff
      v-if="versionView?.viewing && versionView.comparing"
      :diff="versionView.diff"
      :file-name="fileName"
    />
    <Empty v-else-if="!target && !versionLoading" class="flex-1 border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <EyeIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyDescription>
          {{ t("project.workbench.preview.empty") }}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
    <template v-else>
      <Empty
        v-if="failed || preview?.kind === 'unsupported'"
        class="flex-1 border-0"
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileWarning aria-hidden="true" />
          </EmptyMedia>
          <EmptyDescription>
            {{
              failed
                ? t("project.workbench.preview.failed")
                : t("project.workbench.preview.unsupported")
            }}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
      <div v-else-if="!preview" class="flex flex-col gap-2 p-3">
        <Skeleton class="h-4 w-3/4" />
        <Skeleton class="h-4 w-1/2" />
        <Skeleton class="h-4 w-2/3" />
      </div>
      <component
        :is="renderer.component"
        v-else-if="renderer"
        :key="previewRendererKey(previewKey, renderer, preview)"
        class="min-h-0 flex-1"
        :preview="preview"
        :file-name="fileName"
        :file-path="filePath"
        :active="true"
        :mode="mode"
        :reveal="reveal"
        :changed-lines="changedLines"
        compact
        :zoom="100"
        :inverted="inverted"
        :selection-label="t('project.preview.selectedContent')"
        @failed="failed = true"
        @capabilities-change="loadedCapabilities = $event"
      />
    </template>
    <!-- At the card's inset, so the buttons stay concentric with its bottom
         corners as the header's are with the top ones. -->
    <div
      v-if="target && showActions"
      role="toolbar"
      data-testid="workbench-preview-actions"
      :aria-label="t('project.preview.documentControls')"
      class="mt-auto flex shrink-0 items-center justify-between gap-1 border-t p-(--workbench-inset)"
    >
      <Button
        data-action="open-default"
        variant="ghost"
        size="sm"
        class="min-w-0 shrink"
        :disabled="!preview"
        :title="openLabel"
        @click="openWithDefaultApplication(target)"
      >
        <DownloadIcon v-if="isWeb" data-icon="inline-start" />
        <ExternalLinkIcon v-else data-icon="inline-start" />
        <span class="truncate">{{ openLabel }}</span>
      </Button>
      <Button
        v-if="canAnnotate"
        data-action="annotate"
        variant="ghost"
        size="sm"
        @click="emit('annotate')"
      >
        <MessageSquareTextIcon data-icon="inline-start" />
        {{ t("project.preview.annotations.comment") }}
      </Button>
    </div>
  </div>
</template>
