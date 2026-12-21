<script setup lang="ts">
import { useEventListener } from "@vueuse/core";
import { computed, ref } from "vue";
import { cn } from "@/lib/utils";
import { USER_COLOR_CLASSES } from "@/lib/userColors";
import {
  userInitial,
  type PineUserAvatar,
  type PineUserColor,
} from "@/shared/users";

/**
 * A user's picture, their emoji or the first letter of their name, on their
 * colour. The letter also stands in until a picture has loaded.
 */
const props = withDefaults(
  defineProps<{
    name: string;
    avatar: PineUserAvatar | null;
    color: PineUserColor;
    /** The address of a picture, which goes before the rest. */
    picture?: string;
    size?: "xs" | "sm" | "md" | "lg" | "xl";
    class?: string;
  }>(),
  { picture: undefined, size: "md", class: undefined },
);

const SIZES = {
  xs: "size-5 text-[0.625rem]",
  sm: "size-7 text-xs",
  md: "size-9 text-sm",
  lg: "size-14 text-xl",
  xl: "size-24 text-4xl",
} as const;

const EMOJI_SIZES = {
  xs: "text-xs",
  sm: "text-base",
  md: "text-lg",
  lg: "text-3xl",
  xl: "text-5xl",
} as const;

const initial = computed(() => userInitial(props.name));

const loadedPicture = ref<string>();
const failedPicture = ref<string>();
const picture = computed(() =>
  props.picture === failedPicture.value ? undefined : props.picture,
);
const isPictureShown = computed(
  () => picture.value !== undefined && picture.value === loadedPicture.value,
);
// It may only have failed for want of a connection.
useEventListener(window, "online", () => {
  failedPicture.value = undefined;
});
</script>

<template>
  <span
    data-slot="user-avatar"
    aria-hidden="true"
    :class="
      cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-medium leading-none',
        SIZES[props.size],
        USER_COLOR_CLASSES[props.color].tile,
        props.class,
      )
    "
  >
    <template v-if="!isPictureShown">
      <span v-if="props.avatar" :class="EMOJI_SIZES[props.size]">
        {{ props.avatar }}
      </span>
      <template v-else>{{ initial }}</template>
    </template>
    <!-- Google may refuse its pictures to a request that names a page. -->
    <img
      v-if="picture"
      :key="picture"
      :src="picture"
      alt=""
      draggable="false"
      referrerpolicy="no-referrer"
      class="absolute inset-0 size-full object-cover"
      :class="!isPictureShown && 'opacity-0'"
      @load="loadedPicture = picture"
      @error="failedPicture = picture"
    />
  </span>
</template>
