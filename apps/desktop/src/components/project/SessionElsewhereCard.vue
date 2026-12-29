<script setup lang="ts">
import { ArrowDownToLineIcon, ArrowRightLeftIcon } from "@lucide/vue";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  deviceIcon,
  useDeviceProblem,
  useMoveProblem,
} from "@/composables/useEnvironments";
import { isWebClient } from "@/lib/clientRuntime";
import { PINE_CLOUD_ID } from "@/shared/pineCloud";
import type {
  SessionMoveProblem,
  SessionMoveResult,
  SessionMoveState,
} from "@/shared/sessionMoves";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import MoveEndsTasksDialog from "./MoveEndsTasksDialog.vue";

/**
 * Takes the composer's place while a conversation is on its way to another
 * device, or continues there.
 */
const props = defineProps<{
  move: SessionMoveState;
  projectId: string;
  sessionId: string;
  /** YOLO never asks, so background tasks end without a question. */
  isYolo?: boolean;
}>();

const { t } = useI18n();
const reportMoveProblem = useMoveProblem();
const deviceProblem = useDeviceProblem();
const sessionMoves = useSessionMovesStore();
const isBusy = ref(false);
const asksAboutTasks = ref(false);
// A page in a browser cannot show another device's Pine.
const canOpen = !isWebClient();

const isCloud = computed(() => props.move.device.id === PINE_CLOUD_ID);
const device = computed(() =>
  isCloud.value
    ? t("environments.cloud")
    : props.move.device.name || t("environments.anotherDevice"),
);
const isReturning = computed(
  () => props.move.phase === "away" && props.move.isReturning === true,
);
/** Conversations sync by themselves, so this one is taken from the cloud. */
const isSynced = computed(() => sessionMoves.syncsConversations);
const activity = computed(
  () => (props.move.phase === "away" && props.move.activity) || "away",
);
const title = computed(() => {
  switch (props.move.phase) {
    case "uploading":
      return t("environments.card.moving", { device: device.value });
    case "waiting":
      return t("environments.card.waiting", { device: device.value });
    default:
      if (isSynced.value)
        return isReturning.value
          ? t("environments.synced.returning")
          : t(`environments.synced.${activity.value}`, {
              device: device.value,
            });
      return isReturning.value
        ? t("environments.card.returning")
        : t("environments.card.away", { device: device.value });
  }
});
const description = computed(() => {
  switch (props.move.phase) {
    case "uploading":
      return props.move.percent === undefined
        ? t("environments.card.preparing")
        : t("environments.card.uploading", { percent: props.move.percent });
    case "waiting":
      return t("environments.card.waitingDescription");
    default:
      if (isSynced.value)
        return isReturning.value
          ? t("environments.synced.returningDescription")
          : t(`environments.synced.${activity.value}Description`);
      return isReturning.value
        ? t("environments.card.returningDescription", { device: device.value })
        : t("environments.card.awayDescription");
  }
});

type Action = "cancel" | "continueHere" | "open";

function reportContinueProblem(problem: SessionMoveProblem): void {
  if (!isSynced.value) {
    reportMoveProblem(problem, device.value, isCloud.value);
    return;
  }
  // The cloud is asked, not the other device, so some reasons read differently.
  const isOwn =
    problem === "cancelled" ||
    problem === "offline" ||
    problem === "running" ||
    problem === "not-synced";
  toast.error(t("environments.synced.failed"), {
    description: isOwn
      ? t(`environments.synced.problems.${problem}`, { device: device.value })
      : deviceProblem(problem, device.value, isCloud.value),
  });
}

async function run(action: Action, endsTasks = false): Promise<void> {
  const api = window.pine?.sessionMoves;
  if (!api || isBusy.value) return;
  isBusy.value = true;
  try {
    const target = { projectId: props.projectId, sessionId: props.sessionId };
    const result = await (
      action === "continueHere"
        ? api.continueHere({ ...target, ...(endsTasks ? { endsTasks } : {}) })
        : action === "open"
          ? sessionMoves.follow(props.projectId, props.sessionId)
          : api.cancel(target)
    ).catch((): SessionMoveResult => ({ ok: false, problem: "failed" }));
    if (result.ok) return;
    if (result.problem === "background-tasks") asksAboutTasks.value = true;
    else if (action === "continueHere") reportContinueProblem(result.problem);
    else if (action === "open")
      toast.error(t("environments.openFailed", { device: device.value }), {
        description: deviceProblem(result.problem, device.value, isCloud.value),
      });
    else if (result.problem === "cancelled")
      toast.info(t("environments.tooLate", { device: device.value }));
    else
      toast.error(t("environments.cancelFailed"), {
        description: deviceProblem(result.problem, device.value, isCloud.value),
      });
  } finally {
    isBusy.value = false;
  }
}

function endTasks(): void {
  asksAboutTasks.value = false;
  void run("continueHere", true);
}
</script>

<template>
  <div
    data-slot="session-elsewhere"
    class="mx-auto w-full max-w-[var(--session-composer-max-width)] px-[var(--session-composer-gutter)] pb-4"
  >
    <Card
      class="flex-row flex-wrap items-center justify-between gap-x-6 gap-y-4 py-5"
      size="sm"
    >
      <CardHeader class="min-w-0 flex-1 basis-64" role="status">
        <CardTitle class="flex items-center gap-2">
          <Spinner
            v-if="
              move.phase !== 'away' ||
              isReturning ||
              (isSynced && activity === 'running')
            "
            class="size-4 shrink-0"
          />
          <component
            :is="deviceIcon(isCloud ? 'cloud' : 'desktop')"
            v-else
            class="size-4 shrink-0"
            aria-hidden="true"
          />
          <span class="min-w-0">{{ title }}</span>
        </CardTitle>
        <CardDescription class="tabular-nums">
          {{ description }}
        </CardDescription>
      </CardHeader>
      <CardFooter class="flex-wrap gap-2">
        <Button
          v-if="move.phase !== 'away'"
          type="button"
          variant="outline"
          :disabled="isBusy"
          @click="run('cancel')"
        >
          {{ t("environments.card.cancel") }}
        </Button>
        <template v-else-if="isSynced">
          <Button
            v-if="canOpen"
            type="button"
            variant="outline"
            class="max-w-full"
            :disabled="isBusy"
            @click="run('open')"
          >
            <span class="truncate">
              {{ t("environments.synced.open", { device }) }}
            </span>
          </Button>
          <Button
            type="button"
            :disabled="isBusy || isReturning || activity === 'running'"
            @click="run('continueHere', isYolo)"
          >
            <ArrowDownToLineIcon data-icon="inline-start" />
            {{ t("environments.synced.continueHere") }}
          </Button>
        </template>
        <template v-else>
          <Button
            type="button"
            variant="outline"
            :disabled="isBusy || isReturning"
            @click="run('continueHere', isYolo)"
          >
            <ArrowRightLeftIcon data-icon="inline-start" />
            {{ t("environments.card.moveBack") }}
          </Button>
          <Button
            v-if="canOpen"
            type="button"
            :disabled="isBusy"
            @click="run('open')"
          >
            {{ t("environments.card.open") }}
          </Button>
        </template>
      </CardFooter>
    </Card>
    <MoveEndsTasksDialog
      v-model:open="asksAboutTasks"
      :continues-here="isSynced"
      @confirm="endTasks"
    />
  </div>
</template>
