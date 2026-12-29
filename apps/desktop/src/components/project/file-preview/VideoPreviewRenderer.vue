<script setup lang="ts">
import { computed, inject, onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useIdleControls } from "./useIdleControls";
import PreviewMediaControls from "./PreviewMediaControls.vue";
import { useMediaDetails } from "./mediaDetails";
import {
  previewAnnotationsKey,
  type AnnotationRevealRequest,
  type PreviewRendererEvents,
  type PreviewRendererProps,
} from "./previewRenderer";

const props = defineProps<PreviewRendererProps>();
const emit = defineEmits<PreviewRendererEvents>();
const annotations = inject(previewAnnotationsKey, undefined);
const root = useTemplateRef<HTMLElement>("root");
const video = useTemplateRef<HTMLVideoElement>("video");
const controls =
  useTemplateRef<InstanceType<typeof PreviewMediaControls>>("controls");
const fullscreen = computed(() => controls.value?.fullscreen ?? false);
// In full screen the controls float over the picture, and step aside while it
// plays and nobody is using them.
const {
  visible: controlsVisible,
  wake,
  hovered: controlsHovered,
} = useIdleControls(
  () =>
    fullscreen.value &&
    Boolean(controls.value?.playing) &&
    !controls.value?.speedMenuOpen,
);
const describe = useMediaDetails(
  "video",
  () => (props.preview.kind === "video" ? props.preview.url : ""),
  (properties) => emit("metadataChange", { properties }),
);

function videoLoaded(): void {
  if (!video.value) return;
  emit("metadataChange", {
    width: video.value.videoWidth,
    height: video.value.videoHeight,
    duration: video.value.duration,
  });
  void describe(video.value.duration);
  // Time comments are made on the timeline once its length is known.
  if (annotations) emit("capabilitiesChange", { annotateTime: true });
  else if (props.compact) emit("capabilitiesChange", { annotateInTab: true });
}

/** Shows a time comment: its first frame, paused. */
function revealAnnotation({ shape }: AnnotationRevealRequest): void {
  const element = video.value;
  if (!element || shape?.kind !== "time") return;
  element.pause();
  element.currentTime = shape.start;
}

watch(
  () => props.active,
  (active) => {
    if (!active) video.value?.pause();
  },
);
onBeforeUnmount(() => video.value?.pause());

defineExpose({ revealAnnotation });
</script>

<template>
  <div
    v-if="preview.kind === 'video'"
    ref="root"
    tabindex="-1"
    class="relative flex h-full min-h-0 flex-col outline-none"
    :class="[
      fullscreen
        ? 'dark dark-surface bg-black text-foreground'
        : 'bg-background',
      !controlsVisible && 'cursor-none',
    ]"
    @pointermove="wake"
    @pointerdown="wake"
  >
    <div
      class="flex min-h-0 flex-1 items-center justify-center overflow-hidden"
      :class="!fullscreen && 'p-6 pb-3'"
    >
      <video
        ref="video"
        :src="preview.url"
        :aria-label="fileName"
        preload="metadata"
        :class="
          fullscreen
            ? 'size-full object-contain'
            : 'max-h-full max-w-full rounded-lg'
        "
        @loadedmetadata="videoLoaded"
        @click="controls?.togglePlay()"
        @dblclick="controls?.toggleFullscreen()"
        @error="emit('failed')"
      />
    </div>
    <div
      data-slot="video-controls"
      :data-hidden="controlsVisible ? undefined : ''"
      :class="
        fullscreen
          ? 'pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/50 to-transparent px-6 pt-20 pb-5 [--muted-foreground:rgb(255_255_255/0.8)] [--input:rgb(255_255_255/0.3)] transition-opacity duration-300 data-hidden:opacity-0 motion-reduce:transition-none'
          : 'shrink-0 px-4 pb-3'
      "
    >
      <div
        :class="controlsVisible && 'pointer-events-auto'"
        @pointerenter="controlsHovered = true"
        @pointerleave="controlsHovered = false"
      >
        <PreviewMediaControls
          ref="controls"
          kind="video"
          :media="video"
          :active="active"
          :scope="root"
          :fullscreen-target="root"
          @failed="emit('failed')"
        />
      </div>
    </div>
  </div>
</template>
