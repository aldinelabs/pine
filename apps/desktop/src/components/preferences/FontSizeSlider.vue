<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { FieldDescription, FieldTitle } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_FONT_SIZE, FONT_SIZES, type FontSize } from "@/lib/fontScale";
import { cn } from "@/lib/utils";

/**
 * The interface font size, on a slider with a tick for each size. A drag
 * applies when it ends: the slider scales with the interface, so applying
 * on the way would move it from under the pointer.
 */
const props = defineProps<{ size: FontSize }>();
const emit = defineEmits<{ change: [size: FontSize] }>();
const { t } = useI18n();

const LAST = FONT_SIZES.length - 1;
/** The tick under the handle, ahead of `size` during a drag. */
const index = ref(FONT_SIZES.indexOf(props.size));
watch(
  () => props.size,
  (size) => (index.value = FONT_SIZES.indexOf(size)),
);

const shown = computed(() => {
  const size = FONT_SIZES[index.value];
  return size === DEFAULT_FONT_SIZE
    ? t("preferences.fontSizeDefault", { size })
    : t("preferences.fontSizeOption", { size });
});

function move(value: number[] | undefined): void {
  if (value?.[0] !== undefined) index.value = value[0];
}

function commit(position: number | undefined): void {
  const size = position === undefined ? undefined : FONT_SIZES[position];
  if (size !== undefined && size !== props.size) emit("change", size);
}

/** Where the 1rem handle's centre rests on a tick. */
const tickAt = (position: number) =>
  `calc(0.5rem + (100% - 1rem) * ${position / LAST})`;
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-col gap-1">
      <div class="flex items-baseline justify-between gap-3">
        <FieldTitle id="pine-font-size-setting">
          {{ t("preferences.fontSize") }}
        </FieldTitle>
        <span
          data-testid="pine-font-size-value"
          class="shrink-0 text-sm tabular-nums"
          aria-hidden="true"
          >{{ shown }}</span
        >
      </div>
      <FieldDescription>
        {{ t("preferences.fontSizeDescription") }}
      </FieldDescription>
    </div>
    <div class="px-2">
      <Slider
        data-testid="pine-font-size-slider"
        class="cursor-pointer py-2"
        :model-value="[index]"
        :min="0"
        :max="LAST"
        :step="1"
        @update:model-value="move"
        @value-commit="commit($event[0])"
      >
        <template #thumb>
          <span
            aria-labelledby="pine-font-size-setting"
            :aria-valuetext="shown"
          />
        </template>
      </Slider>
      <!-- The slider itself is what the keyboard and screen readers use. -->
      <div class="relative mt-0.5 h-7" aria-hidden="true">
        <button
          v-for="(option, position) in FONT_SIZES"
          :key="option"
          type="button"
          tabindex="-1"
          data-testid="pine-font-size-tick"
          :class="
            cn(
              'absolute top-0 flex -translate-x-1/2 cursor-pointer flex-col items-center gap-1 text-xs whitespace-nowrap tabular-nums transition-colors hover:text-foreground active:text-foreground',
              position === index ? 'text-foreground' : 'text-muted-foreground',
            )
          "
          :style="{ left: tickAt(position) }"
          @click="commit(position)"
        >
          <span class="h-1.5 w-px bg-current" />
          {{ t("preferences.fontSizeOption", { size: option }) }}
        </button>
      </div>
    </div>
  </div>
</template>
