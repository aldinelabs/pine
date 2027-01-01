<script setup lang="ts">
import {
  ArrowLeftIcon,
  ShieldCheckIcon,
  CheckIcon,
  HeartIcon,
  ImageIcon,
  LockIcon,
  VideoIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UnplugIcon,
  WrenchIcon,
} from "@lucide/vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useMediaQuery } from "@vueuse/core";
import { injectListboxRootContext, ListboxContent, ListboxItem } from "reka-ui";
import type { Component, HTMLAttributes } from "vue";
import { computed, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CommandSeparator, useCommand } from "@/components/ui/command";
import { Spinner } from "@/components/ui/spinner";
import { useModelNotices } from "@/composables/useModelNotices";
import { usePlanModels } from "@/composables/usePlanModels";
import { useProviderName } from "@/composables/useProviderName";
import { scaledPx } from "@/lib/fontScale";
import { cn } from "@/lib/utils";
import type {
  PineDecisionsModelDescriptor,
  PineImageModelDescriptor,
  PineVideoModelDescriptor,
  PineModelDescriptor,
  PineProviderDescriptor,
} from "@/shared/models";
import { isOctavoProvider, OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import type { OctavoPlanModel } from "@/shared/octavoContent";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { pineModelKey, useModelsStore } from "@/stores/models";
import ModelCapabilities from "./ModelCapabilities.vue";
import ModelTierBadge from "./ModelTierBadge.vue";
import ModelIcon from "./ModelIcon.vue";
import ProviderIcon from "./ProviderIcon.vue";

type PickerView = "models" | "providers";
type PickerAction = "manage" | "back" | "add-custom-model";

interface PickerRowBase {
  /** Stable identity for the row inside the virtualized list. */
  id: string;
  /** Row height in pixels; the virtualizer positions rows from this value. */
  height: number;
  /** Text the search matches against, mirroring the rendered row text. */
  text: string;
  /** Its place in a group that one border sets apart. */
  frame?: "first" | "middle" | "last";
}

type PickerRow =
  | (PickerRowBase & {
      kind: "action";
      action: PickerAction;
      icon: Component;
      label: string;
      value: string;
    })
  | (PickerRowBase & { kind: "heading"; heading: string })
  | (PickerRowBase & { kind: "separator" })
  | (PickerRowBase & {
      kind: "model";
      model: PineModelDescriptor;
      groupId: string;
    })
  | (PickerRowBase & { kind: "image"; model: PineImageModelDescriptor })
  | (PickerRowBase & { kind: "video"; model: PineVideoModelDescriptor })
  | (PickerRowBase & { kind: "decisions"; model: PineDecisionsModelDescriptor })
  | (PickerRowBase & { kind: "locked"; model: OctavoPlanModel })
  | (PickerRowBase & { kind: "provider"; provider: PineProviderDescriptor });

interface PickerGroup {
  heading: string;
  id: string;
  isFeatured?: boolean;
  rows: PickerRow[];
}

/** In pixels at the default font size. */
const ROW_HEIGHT = {
  action: 32,
  heading: 28,
  model: 50,
  /** One more line of small text in a model row, or two where it is narrow. */
  notice: 18,
  noticeNarrow: 34,
  provider: 50,
  /** A provider row plus 4px clear above and below its border. */
  featuredProvider: 58,
  separator: 9,
} as const;
/** Clear above and below a group's border, and again inside it. */
const frameGap = computed(() => scaledPx(4));

/**
 * Rows render through reka's ListboxItem instead of the generated CommandItem:
 * CommandItem keeps per-instance filter scores and memoizes its wrapper props,
 * both of which break inside a windowed list. The style string mirrors
 * `components/ui/command/CommandItem.vue`; `h-full` fills the windowed row.
 */
const ROW_CLASS =
  "relative flex h-full w-full cursor-default items-center gap-2 rounded-xl px-2 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-2xl [&_svg:not([class*=size-])]:size-4 data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 data-highlighted:bg-muted data-highlighted:text-foreground data-highlighted:*:[svg]:text-foreground";

const props = withDefaults(
  defineProps<{
    favoriteKeys: readonly string[];
    purpose?:
      | "session"
      | "default"
      | "utility"
      | "approval"
      | "promptRewrite"
      | "liveTranslation"
      | "image"
      | "video"
      | "decisions";
    sessionId?: string;
    view: PickerView;
    class?: HTMLAttributes["class"];
    /** Whether to list the models that a larger plan would add. */
    offersPlans?: boolean;
  }>(),
  { purpose: "session", offersPlans: true },
);

const emit = defineEmits<{
  addCustomModel: [];
  deleteCustomModel: [model: PineModelDescriptor];
  deleteCustomProvider: [provider: PineProviderDescriptor];
  disconnectProvider: [provider: PineProviderDescriptor];
  editCustomModel: [model: PineModelDescriptor];
  editCustomProvider: [provider: PineProviderDescriptor];
  selectDecisionsModel: [model: PineDecisionsModelDescriptor];
  selectImageModel: [model: PineImageModelDescriptor];
  selectVideoModel: [model: PineVideoModelDescriptor];
  selectModel: [model: PineModelDescriptor];
  showPlan: [plan: string];
  selectProvider: [provider: PineProviderDescriptor];
  selectView: [view: PickerView];
}>();

const { t } = useI18n();
const providerName = useProviderName();
const modelsStore = useModelsStore();
const autoApprovalStore = useAutoApprovalStore();
const { filterState } = useCommand();
const listbox = injectListboxRootContext();
const contentRef = ref<{ $el?: HTMLElement } | null>(null);
const scrollElement = ref<HTMLElement | null>(null);

const modelNotices = useModelNotices();
const planModels = usePlanModels();
const isNarrow = useMediaQuery("(max-width: 639px)");
const isDecisionsPurpose = computed(() => props.purpose === "decisions");
const isImagePurpose = computed(() => props.purpose === "image");
const isVideoPurpose = computed(() => props.purpose === "video");
const sessionSelection = computed(() =>
  modelsStore.selectionFor(props.sessionId),
);

/** A model's row grows with what has to be said about the model. */
const modelRowHeight = (model: { notices?: readonly string[] }) =>
  scaledPx(ROW_HEIGHT.model) +
  modelNotices(model).length *
    (isNarrow.value
      ? scaledPx(ROW_HEIGHT.noticeNarrow)
      : scaledPx(ROW_HEIGHT.notice));

const chatGroups = computed<PickerGroup[]>(() => {
  const isForConversations =
    props.purpose === "session" || props.purpose === "default";
  const providers = modelsStore.providers
    .filter((provider) => provider.configured)
    .map((provider) => ({
      heading: providerName(provider.id, provider.name),
      id: `provider:${provider.id}`,
      isFeatured: isOctavoProvider(provider.id),
      models: modelsStore.models.filter(
        (model) =>
          model.providerId === provider.id &&
          !(isForConversations && model.specialized),
      ),
    }));
  const available = providers.flatMap((group) => group.models);
  return [
    ...providers.filter((group) => group.isFeatured),
    {
      heading: t("models.favorites"),
      id: "favorites",
      models: available.filter((model) =>
        props.favoriteKeys.includes(pineModelKey(model)),
      ),
    },
    ...providers.filter((group) => !group.isFeatured),
  ].map(({ models, ...group }) => ({
    ...group,
    rows: models.map((model): PickerRow => ({
      groupId: group.id,
      height: modelRowHeight(model),
      // A favorite appears in its provider's group too, so the row identity has to include its group.
      id: rowId("model", `${group.id}:${model.providerId}:${model.id}`),
      kind: "model",
      model,
      text: modelRowText(model),
    })),
  }));
});

/**
 * Image, video and Decisions models are lists of their own, without favorites,
 * capabilities or custom-model management. Each provider gets its group.
 */
function specialGroups<
  Model extends {
    id: string;
    name: string;
    providerId: string;
    providerName: string;
    notices?: readonly string[];
  },
>(
  models: readonly Model[],
  row: (model: Model) => { kind: string; model: Model },
): PickerGroup[] {
  const groups = new Map<
    string,
    { heading: string; id: string; isFeatured: boolean; models: Model[] }
  >();
  for (const model of models) {
    const group = groups.get(model.providerId) ?? {
      heading: providerName(model.providerId, model.providerName),
      id: `provider:${model.providerId}`,
      isFeatured: isOctavoProvider(model.providerId),
      models: [],
    };
    group.models.push(model);
    groups.set(model.providerId, group);
  }
  const providers = [...groups.values()];
  return [
    ...providers.filter((group) => group.isFeatured),
    ...providers.filter((group) => !group.isFeatured),
  ].map(({ models: listed, ...group }) => ({
    ...group,
    rows: listed.map(
      (model) =>
        ({
          ...row(model),
          height: modelRowHeight(model),
          id: rowId(group.id, `${model.providerId}:${model.id}`),
          text: modelRowText(model),
        }) as PickerRow,
    ),
  }));
}

/** Of which kind the models are that a larger plan would add to this list. */
const lockedKind = computed(() => {
  switch (props.purpose) {
    case "session":
    case "default":
      return "text";
    case "image":
    case "video":
    case "decisions":
      return props.purpose;
    default:
      // Models that only work in the background are not what to sell.
      return undefined;
  }
});

/** The account's group ends with what its plan lacks, each with the plan. */
const groups = computed<PickerGroup[]>(() => {
  const locked = props.offersPlans
    ? planModels.lacked.value.filter(({ kind }) => kind === lockedKind.value)
    : [];
  return purposeGroups.value.map((group) =>
    group.id === `provider:${OCTAVO_ACCOUNT_PROVIDER_ID}`
      ? {
          ...group,
          rows: [
            ...group.rows,
            ...locked.map((model): PickerRow => ({
              height: modelRowHeight(model),
              id: rowId("locked", model.id),
              kind: "locked",
              model,
              text: modelRowText(model),
            })),
          ],
        }
      : group,
  );
});

const purposeGroups = computed<PickerGroup[]>(() => {
  switch (props.purpose) {
    case "image":
      return specialGroups(modelsStore.imageModels, (model) => ({
        kind: "image",
        model,
      }));
    case "video":
      return specialGroups(modelsStore.videoModels, (model) => ({
        kind: "video",
        model,
      }));
    case "decisions":
      return specialGroups(modelsStore.decisionsModels, (model) => ({
        kind: "decisions",
        model,
      }));
    default:
      return chatGroups.value;
  }
});

function imageModelDetail(model: PineImageModelDescriptor): string {
  if (!model.usesSubscription) return model.id;
  return model.available === false
    ? t("models.picker.chatGptImageSignIn")
    : t("models.picker.chatGptImageHint");
}

function rowId(kind: string, id: string): string {
  return `${kind}:${id}`;
}

function modelRowText(model: { id: string; name: string }): string {
  // Mirrors the rendered row text ("name" then "id" with nothing between).
  return `${model.name}${model.id}`;
}

function isFeatured(provider: PineProviderDescriptor): boolean {
  return isOctavoProvider(provider.id);
}

function providerRowText(provider: PineProviderDescriptor): string {
  return `${provider.name}${provider.id}`;
}

const rows = computed<PickerRow[]>(() => {
  const needle = filterState.search.normalize("NFC").toLowerCase();
  const includes = (text: string): boolean =>
    needle.length === 0 || text.normalize("NFC").toLowerCase().includes(needle);
  const result: PickerRow[] = [];

  if (props.view === "providers") {
    const actionRows: PickerRow[] = [
      {
        action: "back",
        height: scaledPx(ROW_HEIGHT.action),
        icon: ArrowLeftIcon,
        id: rowId("action", "back"),
        kind: "action",
        label: t("models.picker.backToModels"),
        text: t("models.picker.backToModels"),
        value: "back models",
      },
      {
        action: "add-custom-model",
        height: scaledPx(ROW_HEIGHT.action),
        icon: PlusIcon,
        id: rowId("action", "add-custom-model"),
        kind: "action",
        label: t("models.picker.addCustomModel"),
        text: t("models.picker.addCustomModel"),
        value: "add custom model provider endpoint",
      },
    ];
    const actions = actionRows.filter((row) => includes(row.text));

    if (actions.length > 0) {
      result.push(...actions, {
        height: scaledPx(ROW_HEIGHT.separator),
        id: rowId("separator", "providers"),
        kind: "separator",
        text: "",
      });
    }

    const matches = modelsStore.providers.filter((provider) =>
      includes(providerRowText(provider)),
    );
    const providers = [
      ...matches.filter(isFeatured),
      ...matches.filter((provider) => !isFeatured(provider)),
    ];
    if (providers.length > 0) {
      result.push(
        {
          heading: t("providers.picker.all"),
          height: scaledPx(ROW_HEIGHT.heading),
          id: rowId("heading", "providers"),
          kind: "heading",
          text: t("providers.picker.all"),
        },
        ...providers.map((provider): PickerRow => ({
          height: isFeatured(provider)
            ? scaledPx(ROW_HEIGHT.featuredProvider)
            : scaledPx(ROW_HEIGHT.provider),
          id: rowId("provider", provider.id),
          kind: "provider",
          provider,
          text: providerRowText(provider),
        })),
      );
    }

    return result;
  }

  if (includes(t("models.picker.manageServiceOrModel"))) {
    result.push({
      action: "manage",
      height: scaledPx(ROW_HEIGHT.action),
      icon: WrenchIcon,
      id: rowId("action", "manage"),
      kind: "action",
      label: t("models.picker.manageServiceOrModel"),
      text: t("models.picker.manageServiceOrModel"),
      value: "manage configure provider service model",
    });
    result.push({
      height: scaledPx(ROW_HEIGHT.separator),
      id: rowId("separator", "models"),
      kind: "separator",
      text: "",
    });
  }

  for (const group of groups.value) {
    const visible = group.rows.filter((row) => includes(row.text));
    if (visible.length === 0) continue;

    const shown: PickerRow[] = [
      {
        heading: group.heading,
        height: scaledPx(ROW_HEIGHT.heading),
        id: rowId("heading", group.id),
        kind: "heading",
        text: group.heading,
      },
      ...visible,
    ];
    result.push(...(group.isFeatured ? shown.map(framed) : shown));
  }

  return result;
});

/** Makes room in a group's outer rows for the border around all of them. */
function framed(
  row: PickerRow,
  index: number,
  { length }: PickerRow[],
): PickerRow {
  if (index > 0 && index < length - 1) return { ...row, frame: "middle" };
  return {
    ...row,
    frame: index === 0 ? "first" : "last",
    height: row.height + 2 * frameGap.value,
  };
}

/**
 * The borders, placed beside the rows: a row outside the window is not
 * rendered, so no row can hold the border of its group.
 */
const frames = computed(() => {
  const result: { id: string; top: number; height: number }[] = [];
  let offset = 0;
  let top = 0;
  for (const row of rows.value) {
    if (row.frame === "first") top = offset + frameGap.value;
    offset += row.height;
    if (row.frame === "last")
      result.push({ id: row.id, top, height: offset - frameGap.value - top });
  }
  return result;
});

const isEmpty = computed(
  () =>
    !rows.value.some(
      (row) =>
        row.kind === "model" ||
        row.kind === "image" ||
        row.kind === "video" ||
        row.kind === "decisions" ||
        row.kind === "locked" ||
        row.kind === "provider",
    ),
);

const virtualizer = useVirtualizer(
  computed(() => ({
    count: rows.value.length,
    estimateSize: (index: number) =>
      rows.value[index]?.height ?? scaledPx(ROW_HEIGHT.model),
    getItemKey: (index: number) => rows.value[index]?.id ?? index,
    getScrollElement: () => scrollElement.value,
    overscan: 8,
  })),
);

/** Rows inside the viewport, paired with their reserved window slot. */
const visibleRows = computed(() =>
  virtualizer.value.getVirtualItems().flatMap((item) => {
    const row = rows.value[item.index];
    return row ? [{ ...item, row }] : [];
  }),
);

function attachScrollElement(): void {
  scrollElement.value = contentRef.value?.$el ?? null;
}

watch(contentRef, attachScrollElement, { flush: "post" });

// Rows are re-laid out from scratch on every keystroke, so keep the viewport at
// the top instead of leaving the reader in the middle of a shorter list.
watch(
  () => filterState.search,
  () => {
    if (scrollElement.value) scrollElement.value.scrollTop = 0;
  },
);

const typeahead = ref("");
let typeaheadTimer: ReturnType<typeof setTimeout> | undefined;

function highlightRowAt(index: number): void {
  if (!rows.value[index]) return;
  virtualizer.value.scrollToIndex(index, { align: "auto" });
  requestAnimationFrame(() => {
    const element = scrollElement.value?.querySelector<HTMLElement>(
      `[data-row-index="${index}"] [data-reka-collection-item]`,
    );
    if (element) listbox.changeHighlight(element);
  });
}

/**
 * The listbox only mounts the visible window, so Home/End and typeahead are
 * resolved against the full row list instead of the mounted items.
 */
function handleListKeydown(event: KeyboardEvent): void {
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    highlightRowAt(event.key === "Home" ? 0 : rows.value.length - 1);
    return;
  }
  if (
    event.key.length !== 1 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return;
  }
  typeahead.value += event.key.toLowerCase();
  clearTimeout(typeaheadTimer);
  typeaheadTimer = setTimeout(() => {
    typeahead.value = "";
  }, 500);
  const index = rows.value.findIndex((row) =>
    row.text.toLowerCase().includes(typeahead.value),
  );
  if (index >= 0) highlightRowAt(index);
}

onUnmounted(() => {
  clearTimeout(typeaheadTimer);
});

function isSelected(model: PineModelDescriptor): boolean {
  const selected =
    props.purpose === "default"
      ? modelsStore.defaultSelection
      : props.purpose === "utility"
        ? modelsStore.utilitySelection
        : props.purpose === "approval"
          ? modelsStore.approvalSelection
          : props.purpose === "promptRewrite"
            ? modelsStore.promptRewriteSelection
            : props.purpose === "liveTranslation"
              ? modelsStore.liveTranslationSelection
              : sessionSelection.value;
  return (
    selected?.providerId === model.providerId && selected.modelId === model.id
  );
}

function isImageModelSelected(model: PineImageModelDescriptor): boolean {
  const selected = modelsStore.imageSelection;
  return (
    selected?.providerId === model.providerId && selected.modelId === model.id
  );
}
function isVideoModelSelected(model: PineVideoModelDescriptor): boolean {
  const selected = modelsStore.videoSelection;
  return (
    selected?.providerId === model.providerId && selected.modelId === model.id
  );
}

function isDecisionsModelSelected(
  model: PineDecisionsModelDescriptor,
): boolean {
  const { decisionsModel, decisionsProviderId = "openrouter" } =
    modelsStore.effectiveDecisions(autoApprovalStore.settings);
  return (
    decisionsProviderId === model.providerId && decisionsModel === model.id
  );
}

function canConfigure(provider: PineProviderDescriptor): boolean {
  return provider.authMethods.length > 0;
}

function runAction(row: PickerRow & { kind: "action" }): void {
  if (row.action === "manage") emit("selectView", "providers");
  else if (row.action === "back") emit("selectView", "models");
  else emit("addCustomModel");
}

/**
 * Picking a row resets the query, matching the generated CommandItem behavior,
 * so the next open starts from the full list.
 */
function withSearchReset(action: () => void): void {
  filterState.search = "";
  action();
}
</script>

<template>
  <ListboxContent
    ref="contentRef"
    data-slot="command-list"
    :class="
      cn(
        'no-scrollbar h-[50vh] min-h-72 max-h-[50vh] scroll-py-1 overflow-x-hidden overflow-y-auto p-1 outline-none',
        props.class,
      )
    "
    @keydown="handleListKeydown"
  >
    <div
      :style="{
        height: `${virtualizer.getTotalSize()}px`,
        position: 'relative',
        width: '100%',
      }"
    >
      <div
        v-for="frame in frames"
        :key="`frame:${frame.id}`"
        aria-hidden="true"
        data-testid="octavo-models-frame"
        class="pointer-events-none absolute inset-x-0 rounded-[calc(var(--radius-xl)+0.25rem)] border border-primary/50 in-data-[slot=dialog-content]:rounded-[calc(var(--radius-2xl)+0.25rem)]"
        :style="{ height: `${frame.height}px`, top: `${frame.top}px` }"
      />
      <div
        v-for="{ index, key, row, size, start } in visibleRows"
        :key="String(key)"
        :class="
          cn(
            row.frame && 'px-1',
            row.frame === 'first' && 'pt-2',
            row.frame === 'last' && 'pb-2',
          )
        "
        :data-row-index="index"
        :style="{
          height: `${size}px`,
          left: '0px',
          overflowAnchor: 'none',
          position: 'absolute',
          top: '0px',
          transform: `translateY(${start}px)`,
          width: '100%',
        }"
      >
        <div
          v-if="row.kind === 'heading'"
          class="flex h-full w-full items-center px-2 text-xs font-medium text-muted-foreground"
        >
          {{ row.heading }}
        </div>

        <CommandSeparator
          v-else-if="row.kind === 'separator'"
          class="my-1 w-full"
        />

        <ListboxItem
          v-else-if="row.kind === 'action'"
          :class="ROW_CLASS"
          data-picker-row="action"
          :data-value="row.value"
          :value="row.value"
          @select="withSearchReset(() => runAction(row))"
        >
          <component :is="row.icon" aria-hidden="true" />
          {{ row.label }}
        </ListboxItem>

        <ListboxItem
          v-else-if="row.kind === 'image'"
          :class="ROW_CLASS"
          data-picker-row="image"
          :data-value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          :disabled="row.model.available === false"
          :value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          @select="withSearchReset(() => emit('selectImageModel', row.model))"
        >
          <CheckIcon
            v-if="isImageModelSelected(row.model)"
            aria-hidden="true"
          />
          <ModelIcon v-else :model="row.model">
            <template #fallback><ImageIcon aria-hidden="true" /></template>
          </ModelIcon>
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="flex min-w-0 items-center gap-1.5">
              <span class="truncate">{{ row.model.name }}</span>
              <ModelTierBadge
                :tier="row.model.tier"
                :is-test="row.model.isTest"
              />
            </span>
            <span class="truncate text-xs font-normal text-muted-foreground">
              {{ imageModelDetail(row.model) }}
            </span>
            <span
              v-for="notice in modelNotices(row.model)"
              :key="notice"
              data-testid="model-notice"
              class="line-clamp-2 text-xs text-balance font-normal text-muted-foreground"
              :title="notice"
              >{{ notice }}</span
            >
          </span>
        </ListboxItem>
        <ListboxItem
          v-else-if="row.kind === 'video'"
          :class="ROW_CLASS"
          data-picker-row="video"
          :data-value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          :value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          @select="withSearchReset(() => emit('selectVideoModel', row.model))"
        >
          <CheckIcon
            v-if="isVideoModelSelected(row.model)"
            aria-hidden="true"
          />
          <ModelIcon v-else :model="row.model">
            <template #fallback><VideoIcon aria-hidden="true" /></template>
          </ModelIcon>
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="flex min-w-0 items-center gap-1.5">
              <span class="truncate">{{ row.model.name }}</span>
              <ModelTierBadge
                :tier="row.model.tier"
                :is-test="row.model.isTest"
              />
            </span>
            <span class="truncate text-xs font-normal text-muted-foreground">
              {{ row.model.id }}
            </span>
            <span
              v-for="notice in modelNotices(row.model)"
              :key="notice"
              data-testid="model-notice"
              class="line-clamp-2 text-xs text-balance font-normal text-muted-foreground"
              :title="notice"
              >{{ notice }}</span
            >
          </span>
        </ListboxItem>

        <ListboxItem
          v-else-if="row.kind === 'decisions'"
          :class="ROW_CLASS"
          data-picker-row="decisions"
          :data-value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          :value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          @select="
            withSearchReset(() => emit('selectDecisionsModel', row.model))
          "
        >
          <CheckIcon
            v-if="isDecisionsModelSelected(row.model)"
            aria-hidden="true"
          />
          <ModelIcon v-else :model="row.model">
            <template #fallback>
              <ShieldCheckIcon aria-hidden="true" />
            </template>
          </ModelIcon>
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="flex min-w-0 items-center gap-1.5">
              <span class="truncate">{{ row.model.name }}</span>
              <ModelTierBadge
                :tier="row.model.tier"
                :is-test="row.model.isTest"
              />
            </span>
            <span class="truncate text-xs font-normal text-muted-foreground">{{
              row.model.id
            }}</span>
            <span
              v-for="notice in modelNotices(row.model)"
              :key="notice"
              data-testid="model-notice"
              class="line-clamp-2 text-xs text-balance font-normal text-muted-foreground"
              :title="notice"
              >{{ notice }}</span
            >
          </span>
        </ListboxItem>

        <ListboxItem
          v-else-if="row.kind === 'locked'"
          :class="ROW_CLASS"
          data-picker-row="locked"
          :data-value="`${row.model.name} ${row.model.id}`"
          :value="`${row.model.name} ${row.model.id}`"
          @select="withSearchReset(() => emit('showPlan', row.model.minPlan))"
        >
          <LockIcon aria-hidden="true" />
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate">{{ row.model.name }}</span>
            <span class="truncate text-xs font-normal text-muted-foreground">
              {{ row.model.id }}
            </span>
            <span
              v-for="notice in modelNotices(row.model)"
              :key="notice"
              data-testid="model-notice"
              class="line-clamp-2 text-xs text-balance font-normal text-muted-foreground"
              :title="notice"
              >{{ notice }}</span
            >
          </span>
          <Badge variant="secondary" class="ml-auto shrink-0">
            {{ planModels.planName(row.model.minPlan) }}
          </Badge>
        </ListboxItem>

        <ListboxItem
          v-else-if="row.kind === 'provider'"
          :class="
            cn(
              ROW_CLASS,
              isFeatured(row.provider) &&
                'my-1 h-[calc(100%-0.5rem)] border border-primary/50 px-[7px]',
            )
          "
          :data-featured="isFeatured(row.provider) || undefined"
          data-picker-row="provider"
          :data-value="`${row.provider.name} ${row.provider.id}`"
          :disabled="
            !row.provider.isCustom &&
            !row.provider.configured &&
            !canConfigure(row.provider)
          "
          :value="`${row.provider.name} ${row.provider.id}`"
          @select="withSearchReset(() => emit('selectProvider', row.provider))"
        >
          <ProviderIcon
            :provider-id="row.provider.id"
            :provider-name="row.provider.name"
          />
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate">{{ row.provider.name }}</span>
            <span class="truncate text-xs font-normal text-muted-foreground">
              {{ row.provider.id }} ·
              {{
                t("providers.modelCount", {
                  count: row.provider.modelCount,
                })
              }}
            </span>
          </span>
          <span
            data-slot="provider-actions"
            class="ml-auto flex shrink-0 items-center gap-1"
          >
            <Badge v-if="row.provider.configured" variant="secondary">
              {{ t("providers.connected") }}
            </Badge>
            <Badge
              v-if="row.provider.source === 'pi'"
              variant="outline"
              data-testid="provider-pi-badge"
              :title="t('providers.pi.title')"
            >
              {{ t("providers.pi.label") }}
            </Badge>
            <template v-if="row.provider.isCustom">
              <Badge variant="outline">
                {{ t("providers.custom.label") }}
              </Badge>
              <Button
                type="button"
                data-testid="custom-provider-edit"
                variant="ghost"
                size="icon-sm"
                :aria-label="t('providers.custom.edit')"
                :title="t('providers.custom.edit')"
                @pointerdown.stop
                @click.stop="emit('editCustomProvider', row.provider)"
              >
                <PencilIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                data-testid="custom-provider-delete"
                variant="ghost"
                size="icon-sm"
                :aria-label="t('providers.custom.delete')"
                :title="t('providers.custom.delete')"
                @pointerdown.stop
                @click.stop="emit('deleteCustomProvider', row.provider)"
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            </template>
            <Button
              v-if="
                row.provider.configured &&
                !row.provider.isCustom &&
                !row.provider.readOnly
              "
              type="button"
              data-testid="provider-disconnect"
              variant="ghost"
              size="icon-sm"
              :aria-label="
                t('providers.disconnect', {
                  provider: row.provider.name,
                })
              "
              :title="
                t('providers.disconnect', {
                  provider: row.provider.name,
                })
              "
              @pointerdown.stop
              @click.stop="emit('disconnectProvider', row.provider)"
            >
              <UnplugIcon aria-hidden="true" />
            </Button>
          </span>
        </ListboxItem>

        <ListboxItem
          v-else
          :class="ROW_CLASS"
          data-picker-row="model"
          :data-value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          :value="`${row.model.providerName} ${row.model.name} ${row.model.id}`"
          @select="withSearchReset(() => emit('selectModel', row.model))"
        >
          <CheckIcon v-if="isSelected(row.model)" aria-hidden="true" />
          <ProviderIcon
            v-else
            :provider-id="row.model.providerId"
            :provider-name="row.model.providerName"
          />
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="flex min-w-0 items-center gap-1.5">
              <span class="truncate">{{ row.model.name }}</span>
              <ModelTierBadge
                :tier="row.model.tier"
                :is-test="row.model.isTest"
              />
            </span>
            <span class="truncate text-xs font-normal text-muted-foreground">
              {{ row.model.id }}
            </span>
            <span
              v-for="notice in modelNotices(row.model)"
              :key="notice"
              data-testid="model-notice"
              class="line-clamp-2 text-xs text-balance font-normal text-muted-foreground"
              :title="notice"
              >{{ notice }}</span
            >
          </span>
          <span class="ml-auto flex shrink-0 items-center gap-1">
            <Badge
              v-if="row.model.source === 'pi'"
              variant="outline"
              data-testid="model-pi-badge"
              :title="t('providers.pi.title')"
            >
              {{ t("providers.pi.label") }}
            </Badge>
            <ModelCapabilities :model="row.model" />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :aria-label="
                modelsStore.isFavorite(row.model)
                  ? t('models.picker.removeFavorite', {
                      model: row.model.name,
                    })
                  : t('models.picker.addFavorite', {
                      model: row.model.name,
                    })
              "
              :aria-pressed="modelsStore.isFavorite(row.model)"
              @pointerdown.stop
              @click.stop="modelsStore.toggleFavorite(row.model)"
            >
              <HeartIcon
                aria-hidden="true"
                :class="
                  cn({
                    'fill-current': modelsStore.isFavorite(row.model),
                  })
                "
              />
            </Button>
            <template
              v-if="row.model.isCustom && row.groupId.startsWith('provider:')"
            >
              <Button
                type="button"
                data-testid="custom-model-edit"
                variant="ghost"
                size="icon-xs"
                :aria-label="t('models.picker.editCustomModel')"
                :title="t('models.picker.editCustomModel')"
                @pointerdown.stop
                @click.stop="emit('editCustomModel', row.model)"
              >
                <PencilIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                data-testid="custom-model-delete"
                variant="ghost"
                size="icon-xs"
                :aria-label="t('models.picker.deleteCustomModel')"
                :title="t('models.picker.deleteCustomModel')"
                @pointerdown.stop
                @click.stop="emit('deleteCustomModel', row.model)"
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            </template>
          </span>
        </ListboxItem>
      </div>
    </div>

    <div
      v-if="isEmpty"
      data-slot="command-empty"
      class="py-6 text-center text-sm"
    >
      <span v-if="modelsStore.isLoading" class="inline-flex items-center gap-2">
        <Spinner />
        {{ t("models.loading") }}
      </span>
      <template v-else>
        {{
          view === "providers"
            ? t("providers.picker.empty")
            : isDecisionsPurpose
              ? t("models.picker.decisionsEmpty")
              : isVideoPurpose
                ? t("models.picker.videoEmpty")
                : isImagePurpose
                  ? t("models.picker.imageEmpty")
                  : t("models.picker.empty")
        }}
      </template>
    </div>
  </ListboxContent>
</template>
