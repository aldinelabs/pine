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
import { usePlanModels } from "@/composables/usePlanModels";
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
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOnboardingStore } from "@/stores/onboarding";
import OctavoLineupRow from "./OctavoLineupRow.vue";

/** Shows what changed in Octavo's line-up as a diff. */
const { t } = useI18n();
const store = useOctavoLineupStore();
const models = useModelsStore();
const autoApproval = useAutoApprovalStore();
const agentDefaults = useAgentDefaultsStore();
const octavoSetup = useOctavoSetupStore();
const onboarding = useOnboardingStore();
const { content, refresh } = useOctavoContent();
const planModels = usePlanModels();
const offer = useOctavoOfferStore();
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

/** Why a model is no longer listed, when that is the plan; and which. */
function planOf(modelId: string): { plan: string; text: string } | undefined {
  const model = planModels.lacked.value.find(({ id }) => id === modelId);
  if (!model) return undefined;
  const { minPlan } = model;
  return {
    plan: minPlan,
    text:
      content.value.modelNotices[`plan_${minPlan}`] ??
      planModels.planName(minPlan),
  };
}

/** Where the person's own choice stands, so nothing changed for them. */
function keptOf(change: Extract<OctavoChange, { type: "swap" }>): string[] {
  return change.work.flatMap((work) => {
    const used = usedFor(work);
    // A choice that the plan no longer has is not one that still stands.
    if (
      !used ||
      (isOctavoProvider(used.providerId ?? "") &&
        (used.modelId === change.to.id || planOf(used.modelId)))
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

interface Line {
  type: "removed" | "added";
  text: string;
  tag?: string;
  notes?: string[];
}
interface Section {
  key: string;
  title: string;
  lines: Line[];
  notes: string[];
  kept: string[];
}

const sections = computed<Section[]>(() => {
  const notesOf = (change: OctavoChange) =>
    notesOfChange(content.value.changeNotes, change);
  const replaced: Section[] = [];
  const removed: Line[] = [];
  const added: Line[] = [];
  for (const change of shown.value) {
    switch (change.type) {
      case "swap":
        replaced.push({
          key: `${change.from.id} ${change.to.id}`,
          title: change.work.map((work) => t(WORK_LABELS[work])).join(" · "),
          lines: [
            {
              type: "removed",
              text: change.from.name,
              tag:
                planOf(change.from.id)?.text ??
                (change.isGone ? t("octavoLineup.gone") : undefined),
            },
            { type: "added", text: change.to.name },
          ],
          notes: notesOf(change),
          kept: keptOf(change),
        });
        break;
      case "setting":
        replaced.push({
          key: change.id,
          title: labelOf(change.id),
          lines: [
            { type: "removed", text: textOf(change.id, change.from) },
            { type: "added", text: textOf(change.id, change.to) },
          ],
          notes: notesOf(change),
          kept: [],
        });
        break;
      case "joined":
      case "left": {
        const type = change.type === "joined" ? "added" : "removed";
        (type === "added" ? added : removed).push({
          type,
          text: change.model.name,
          tag: type === "removed" ? planOf(change.model.id)?.text : undefined,
          notes: notesOf(change),
        });
      }
    }
  }
  const lines = [...removed, ...added];
  if (lines.length === 0) return replaced;
  return [
    ...replaced,
    {
      key: "models",
      title: t("octavoLineup.models"),
      lines,
      notes: [],
      kept: [],
    },
  ];
});
/** The smallest plan that would bring back a model that left for it. */
const neededPlan = computed(() =>
  shown.value
    .flatMap((change) => {
      const gone =
        change.type === "swap"
          ? change.from
          : change.type === "left"
            ? change.model
            : undefined;
      const plan = gone && planOf(gone.id)?.plan;
      return plan ? [plan] : [];
    })
    .at(0),
);

function viewPlans(plan: string): void {
  store.dismiss();
  offer.shown = plan;
}

/** Nothing that follows Octavo changed when models only came or went. */
const isModelsOnly = computed(() =>
  shown.value.every(({ type }) => type === "joined" || type === "left"),
);
</script>

<template>
  <Dialog :open="isOpen" @update:open="(open) => !open && store.dismiss()">
    <DialogContent :show-close-button="false" data-testid="octavo-lineup">
      <DialogHeader>
        <DialogTitle>{{ t("octavoLineup.title") }}</DialogTitle>
        <DialogDescription class="text-balance">
          {{
            t(
              isModelsOnly
                ? "octavoLineup.descriptionModels"
                : "octavoLineup.description",
            )
          }}
        </DialogDescription>
      </DialogHeader>
      <div class="flex max-h-[50vh] flex-col gap-5 overflow-y-auto text-sm">
        <section
          v-for="section in sections"
          :key="section.key"
          class="flex flex-col gap-2"
          data-testid="octavo-lineup-section"
        >
          <h3 class="text-sm font-medium">{{ section.title }}</h3>
          <ul class="shrink-0 overflow-hidden rounded-xl">
            <OctavoLineupRow
              v-for="line in section.lines"
              :key="`${line.type} ${line.text}`"
              v-bind="line"
            />
          </ul>
          <p
            v-for="note in section.notes"
            :key="note"
            class="text-pretty"
            data-testid="octavo-lineup-note"
          >
            {{ note }}
          </p>
          <p
            v-for="kept in section.kept"
            :key="kept"
            class="text-pretty text-muted-foreground"
            data-testid="octavo-lineup-kept"
          >
            {{ kept }}
          </p>
        </section>
      </div>
      <DialogFooter>
        <Button
          v-if="neededPlan"
          type="button"
          variant="outline"
          data-testid="octavo-lineup-plans"
          @click="viewPlans(neededPlan)"
        >
          {{ t("preferences.aldineAccount.viewPlans") }}
        </Button>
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
