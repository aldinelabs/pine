<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useHeightGlide } from "@/composables/useHeightGlide";

/** Glides to the height of what is in it whenever that changes. */
const box = useTemplateRef<HTMLElement>("box");
const content = useTemplateRef<HTMLElement>("content");
useHeightGlide(box, content);
</script>

<template>
  <div ref="box" class="min-w-0">
    <div ref="content"><slot /></div>
  </div>
</template>
