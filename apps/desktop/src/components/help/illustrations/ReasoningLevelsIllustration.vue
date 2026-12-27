<script setup lang="ts">
import { BrainIcon, ZapIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const levels = ["low", "medium", "high", "xhigh"] as const;
</script>

<!-- The reasoning effort slider: further right thinks longer. The thumb
     visits each level and rests longest on Medium, the usual default. -->
<template>
  <div class="flex w-full max-w-md flex-col gap-4 px-4">
    <!-- Inset by the end icons' width plus their gap (1rem + 0.5rem) and
         without column gaps, so each label sits over its stop. -->
    <div class="grid grid-cols-4 px-6">
      <span
        v-for="level in levels"
        :key="level"
        class="text-muted-foreground truncate px-1 text-center text-[0.6875rem] font-medium"
      >
        {{ t(`models.thinkingLevels.${level}`) }}
      </span>
    </div>
    <div class="text-muted-foreground flex items-center gap-2">
      <ZapIcon class="size-4 shrink-0" aria-hidden="true" />
      <div class="help-track">
        <span class="help-fill" />
        <i
          v-for="(level, index) in levels"
          :key="level"
          class="help-dot"
          :style="{ insetInlineStart: `${12.5 + index * 25}%` }"
        />
        <span class="help-thumb" />
      </div>
      <BrainIcon class="size-4 shrink-0" aria-hidden="true" />
    </div>
  </div>
</template>

<style scoped>
.help-track {
  position: relative;
  flex: 1;
  height: 22px;
  border-radius: 11px;
  background: color-mix(in oklab, var(--foreground) 8%, transparent);
}

.help-fill {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: calc(37.5% + 7px);
  border-radius: 11px;
  background: color-mix(in oklab, var(--foreground) 18%, transparent);
  animation: help-fill 6s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}

.help-dot {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 4px;
  margin-block-start: -2px;
  margin-inline-start: -2px;
  border-radius: 50%;
  background: color-mix(in oklab, var(--foreground) 30%, transparent);
}

.help-thumb {
  position: absolute;
  top: -3px;
  inset-inline-start: 37.5%;
  width: 14px;
  height: 28px;
  margin-inline-start: -7px;
  border-radius: 7px;
  background: var(--foreground);
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.25);
  animation: help-thumb 6s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}

@keyframes help-thumb {
  0%,
  15% {
    inset-inline-start: 12.5%;
  }
  20%,
  50% {
    inset-inline-start: 37.5%;
  }
  55%,
  70% {
    inset-inline-start: 62.5%;
  }
  75%,
  90% {
    inset-inline-start: 87.5%;
  }
  95%,
  100% {
    inset-inline-start: 12.5%;
  }
}

@keyframes help-fill {
  0%,
  15% {
    width: calc(12.5% + 7px);
  }
  20%,
  50% {
    width: calc(37.5% + 7px);
  }
  55%,
  70% {
    width: calc(62.5% + 7px);
  }
  75%,
  90% {
    width: calc(87.5% + 7px);
  }
  95%,
  100% {
    width: calc(12.5% + 7px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .help-fill,
  .help-thumb {
    animation: none;
  }
}
</style>
