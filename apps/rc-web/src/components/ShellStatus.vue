<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { StatusView } from "@/view";

defineProps<{ status: StatusView }>();
const { t } = useI18n();
</script>

<template>
  <EmptyHeader>
    <EmptyTitle v-if="status.title">{{ t(status.title) }}</EmptyTitle>
    <EmptyDescription
      class="flex items-center justify-center gap-2"
      :class="{ 'min-h-[2lh]': status.code !== undefined }"
      data-testid="rc-status"
    >
      <Spinner v-if="status.busy && !status.code" class="shrink-0" />
      <span>{{ t(status.message.key, status.message.values ?? {}) }}</span>
    </EmptyDescription>
    <!-- Read out digit by digit, not as one large number. -->
    <p
      v-if="status.code"
      class="mt-2 font-heading text-4xl font-semibold tracking-[0.2em] text-foreground tabular-nums"
      :aria-label="[...status.code].join(' ')"
      data-testid="rc-code"
    >
      {{ status.code.slice(0, 3) }} {{ status.code.slice(3) }}
    </p>
    <!-- As tall as the number, so that nothing moves when it comes. -->
    <Skeleton
      v-else-if="status.code === null"
      class="mt-2 h-10 w-48"
      data-testid="rc-code-loading"
    />
  </EmptyHeader>

  <EmptyContent v-if="status.actions.length" class="w-full">
    <Button
      v-for="action in status.actions"
      :key="action.label"
      type="button"
      class="w-full"
      :variant="action.primary ? 'default' : 'outline'"
      @click="action.run"
    >
      {{ t(action.label) }}
    </Button>
  </EmptyContent>
</template>
