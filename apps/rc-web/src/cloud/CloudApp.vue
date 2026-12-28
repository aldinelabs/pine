<script setup lang="ts">
import { CloudIcon, LogOutIcon, MonitorIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import ShellPage from "@/components/ShellPage.vue";
import ShellStatus from "@/components/ShellStatus.vue";
import { Button } from "@/components/ui/button";
import { EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import type { MessageKey } from "@/i18n";
import { COMPUTERS_URL } from "./cloud";
import { view, type MachineState } from "./view";

const { t } = useI18n();
const current = computed(() => view.value);

const MACHINE_TEXT: Record<MachineState, MessageKey> = {
  asleep: "cloudAsleep",
  stopping: "cloudStopping",
  waking: "cloudStarting",
  awake: "cloudAwake",
};
</script>

<template>
  <ShellPage v-if="current.kind !== 'pine'">
    <ShellStatus v-if="current.kind === 'status'" :status="current" />
    <template v-else>
      <EmptyHeader>
        <EmptyTitle>{{ t("cloudTitle") }}</EmptyTitle>
      </EmptyHeader>
      <Item
        as-child
        variant="outline"
        size="sm"
        class="text-left"
        data-testid="cloud-machine"
      >
        <button type="button" @click="current.open">
          <ItemMedia variant="icon">
            <CloudIcon />
          </ItemMedia>
          <ItemContent class="min-w-0">
            <ItemTitle>Pine</ItemTitle>
            <ItemDescription>
              {{
                t(
                  current.machine
                    ? MACHINE_TEXT[current.machine]
                    : "cloudChecking",
                )
              }}
            </ItemDescription>
          </ItemContent>
        </button>
      </Item>
      <EmptyContent class="w-full">
        <div class="flex w-full flex-wrap justify-center gap-2">
          <Button as-child variant="outline">
            <a :href="COMPUTERS_URL">
              <MonitorIcon data-icon="inline-start" />
              {{ t("yourComputers") }}
            </a>
          </Button>
          <Button type="button" variant="ghost" @click="current.signOut">
            <LogOutIcon data-icon="inline-start" />
            {{ t("signOut") }}
          </Button>
        </div>
      </EmptyContent>
    </template>
  </ShellPage>
</template>
