<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAgentDefaultText } from "@/composables/useAgentDefaultText";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { isOctavoProvider } from "@/shared/octavo";
import {
  notesOfChange,
  type OctavoChange,
  type OctavoWork,
} from "@/shared/octavoLineup";
import { useAgentDefaultsStore } from "@/stores/agentDefaults";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";
import { useOctavoLineupStore } from "@/stores/octavoLineup";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOnboardingStore } from "@/stores/onboarding";
import OctavoLineupRow from "./OctavoLineupRow.vue";

/** Shows what changed in Octavo's line-up like a substitution in football. */
const { t } = useI18n();
const store = useOctavoLineupStore();
const models = useModelsStore();
const autoApproval = useAutoApprovalStore();
const agentDefaults = useAgentDefaultsStore();
const octavoSetup = useOctavoSetupStore();
const onboarding = useOnboardingStore();
const { content, refresh } = useOctavoContent();
const { labelOf, textOf } = useAgentDefaultText();
agentDefaults.connect();
store.connect();

/** Kept while the dialog closes, so that its content does not go first. */
const shown = ref<OctavoChange[]>([]);
/** The notes are read before it opens, as they came with the change. */
const isReady = ref(false);
watch(
  () => store.changes,
  async (changes) => {
    if (changes.length === 0) {
      isReady.value = false;
      return;
    }
    await Promise.allSettled([refresh(), autoApproval.load()]);
    if (store.changes !== changes) return;
    shown.value = changes;
    isReady.value = true;
  },
  { immediate: true },
);
/** After the first run, and after the questions there may be. */
const isOpen = computed(
  () =>
    isReady.value &&
    !onboarding.isCovering &&
    !octavoSetup.isOpen &&
    agentDefaults.offers.length === 0,
);

const WORK_LABELS: Readonly<Record<OctavoWork, string>> = {
  chat: "octavoLineup.chat",
  title: "preferences.utilityModel",
  approval: "preferences.approvalModel",
  prompt: "preferences.promptRewriteModel",
  translation: "preferences.liveTranslationModel",
  image: "preferences.imageModel",
  decisions: "preferences.decisionsModel",
};

/** The model this Pine uses for the work; undefined when none does it. */
function usedFor(
  work: OctavoWork,
): { providerId?: string; modelId: string } | undefined {
  switch (work) {
    case "chat":
      return models.defaultSelection ?? models.selection;
    case "title":
      return models.utilitySelection;
    case "approval":
      return models.approvalSelection;
    case "prompt":
      return models.promptRewriteSelection;
    case "translation":
      return models.liveTranslationSelection;
    case "image":
      return models.imageSelection;
    case "decisions": {
      const settings = models.effectiveDecisions(autoApproval.settings);
      return settings.strategy === "decisions"
        ? {
            providerId: settings.decisionsProviderId ?? "openrouter",
            modelId: settings.decisionsModel,
          }
        : undefined;
    }
  }
}

/** Undefined for a model that is gone, which nobody uses any more. */
function nameOf(used: {
  providerId?: string;
  modelId: string;
}): string | undefined {
  return [
    ...models.models,
    ...models.imageModels,
    ...models.decisionsModels,
  ].find(
    ({ providerId, id }) =>
      providerId === used.providerId && id === used.modelId,
  )?.name;
}

/** Where the person's own choice stands, so nothing changed for them. */
function keptOf(change: Extract<OctavoChange, { type: "swap" }>): string[] {
  return change.work.flatMap((work) => {
    const used = usedFor(work);
    if (
      !used ||
      (isOctavoProvider(used.providerId ?? "") && used.modelId === change.to.id)
    )
      return [];
    const model = nameOf(used);
    return [
      change.work.length > 1
        ? t("octavoLineup.keptFor", { work: t(WORK_LABELS[work]), model })
        : t("octavoLineup.kept", { model }),
    ];
  });
}

const cards = computed(() => {
  const notesOf = (change: OctavoChange) =>
    notesOfChange(content.value.changeNotes, change);
  const swaps = shown.value.flatMap((change) => {
    if (change.type === "swap")
      return [
        {
          key: `${change.from.id} ${change.to.id}`,
          title: change.work.map((work) => t(WORK_LABELS[work])).join(" · "),
          to: change.to.name,
          from: change.from.name,
          out: t(change.isGone ? "octavoLineup.gone" : "octavoLineup.out"),
          notes: notesOf(change),
          kept: keptOf(change),
        },
      ];
    if (change.type === "setting")
      return [
        {
          key: change.id,
          title: labelOf(change.id),
          to: textOf(change.id, change.to),
          from: textOf(change.id, change.from),
          out: t("octavoLineup.out"),
          notes: notesOf(change),
          kept: [],
        },
      ];
    return [];
  });
  const moves = (["joined", "left"] as const).flatMap((type) => {
    const rows = shown.value.flatMap((change) =>
      change.type === type ? [{ ...change.model, notes: notesOf(change) }] : [],
    );
    return rows.length > 0 ? [{ type, rows }] : [];
  });
  return { swaps, moves };
});
</script>

<template>
  <Dialog :open="isOpen" @update:open="(open) => !open && store.dismiss()">
    <DialogContent :show-close-button="false" data-testid="octavo-lineup">
      <DialogHeader>
        <DialogTitle>{{ t("octavoLineup.title") }}</DialogTitle>
        <DialogDescription class="text-balance">
          {{ t("octavoLineup.description") }}
        </DialogDescription>
      </DialogHeader>
      <ul class="flex max-h-[50vh] flex-col gap-3 overflow-y-auto">
        <li
          v-for="(card, index) in cards.swaps"
          :key="card.key"
          class="rounded-2xl border p-2"
          :style="{ '--lineup-delay': `${350 + index * 140}ms` }"
          data-testid="octavo-lineup-swap"
        >
          <h3 class="px-2 pt-1 pb-1 text-xs text-muted-foreground">
            {{ card.title }}
          </h3>
          <OctavoLineupRow
            class="lineup-in relative z-10 bg-popover"
            side="in"
            :name="card.to"
            :label="t('octavoLineup.in')"
          />
          <OctavoLineupRow
            class="lineup-out"
            side="out"
            :name="card.from"
            :label="card.out"
          />
          <p
            v-for="note in card.notes"
            :key="note"
            class="px-2 pt-1 pb-1.5 text-pretty"
            data-testid="octavo-lineup-note"
          >
            {{ note }}
          </p>
          <p
            v-for="kept in card.kept"
            :key="kept"
            class="px-2 pt-1 pb-1.5 text-xs text-pretty text-muted-foreground"
            data-testid="octavo-lineup-kept"
          >
            {{ kept }}
          </p>
        </li>
        <li
          v-for="move in cards.moves"
          :key="move.type"
          class="rounded-2xl border p-2"
          :data-testid="`octavo-lineup-${move.type}`"
        >
          <h3 class="px-2 pt-1 pb-1 text-xs text-muted-foreground">
            {{ t(`octavoLineup.${move.type}`) }}
          </h3>
          <template v-for="row in move.rows" :key="row.id">
            <OctavoLineupRow
              :side="move.type === 'joined' ? 'in' : 'out'"
              :name="row.name"
            />
            <p
              v-for="note in row.notes"
              :key="note"
              class="ps-11 pe-2 pb-1.5 text-pretty"
              data-testid="octavo-lineup-note"
            >
              {{ note }}
            </p>
          </template>
        </li>
      </ul>
      <DialogFooter>
        <Button
          type="button"
          data-testid="octavo-lineup-close"
          @click="store.dismiss()"
        >
          {{ t("help.hintDismiss") }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
/* The old one stands in the first row, and the two change places. */
@media (prefers-reduced-motion: no-preference) {
  .lineup-in {
    animation: lineup-on 520ms cubic-bezier(0.3, 0.9, 0.3, 1)
      var(--lineup-delay) backwards;
  }
  .lineup-out {
    animation: lineup-off 520ms cubic-bezier(0.3, 0.9, 0.3, 1)
      var(--lineup-delay) backwards;
  }
}
@keyframes lineup-on {
  from {
    transform: translateY(100%);
  }
}
@keyframes lineup-off {
  from {
    transform: translateY(-100%);
  }
}
</style>
