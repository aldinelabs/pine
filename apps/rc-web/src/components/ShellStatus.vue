<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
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
      data-testid="rc-status"
    >
      <Spinner v-if="status.busy" class="shrink-0" />
      <span>{{ t(status.message.key, status.message.values ?? {}) }}</span>
    </EmptyDescription>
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
