<script setup lang="ts">
import {
  ChevronDownIcon,
  LanguagesIcon,
  LogInIcon,
  MicIcon,
  MicOffIcon,
  Volume2Icon,
  VolumeOffIcon,
} from "@lucide/vue";
import { useResizeObserver } from "@vueuse/core";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { localeShortLabel } from "@/lib/liveContextLocale";
import {
  LIVE_CONTEXT_LOCALES,
  LIVE_CONTEXT_SOURCES,
  LIVE_CONTEXT_TRANSLATION_LANGUAGES,
  sameWrittenLanguage,
  type LiveContextEngine,
  type LiveContextSource,
} from "@/shared/liveContext";

/**
 * Before a capture, one row like the composer's footer: the sources as two
 * independent toggles (at least one stays on), translation as a third, who
 * transcribes (and the languages) in a menu, and Start. The menu's label
 * never truncates: when Start's label does not fit beside the rest, Start gives
 * way to its microphone icon (the label stays its name and tooltip).
 */
const sources = defineModel<LiveContextSource[]>("sources", {
  required: true,
});
const locale = defineModel<string>("locale", { required: true });
/** Who transcribes; "octavo" only while signed in. */
const engine = defineModel<LiveContextEngine>("engine", { required: true });
/** Translate final segments into `translateTo`. */
const translate = defineModel<boolean>("translate", { default: false });
const translateTo = defineModel<string>("translateTo", { required: true });
/** A name, the same in every language. */
const OCTAVO_NAME = "Octavo";
const props = defineProps<{
  /** Signed in to Aldine Account, which Octavo needs. */
  signedIn?: boolean;
  /** Pine has accounts to sign in to. */
  canSignIn?: boolean;
  /** There is a transcript already, so Start continues it. */
  continues?: boolean;
  disabled?: boolean;
}>();
const emit = defineEmits<{ start: []; signIn: [] }>();
const { t, locale: uiLocale } = useI18n();
const startLabel = computed(() =>
  t(
    props.continues
      ? "project.workbench.liveContext.continue"
      : "project.workbench.liveContext.start",
  ),
);

const row = useTemplateRef<HTMLElement>("row");
const measure = useTemplateRef<HTMLElement>("measure");
/** Start shows only its icon: the label would not fit. */
const compact = ref(false);
/** Start with its label, as the sm button draws it: icon, gap, padding. */
const START_CHROME = 16 + 4 + 8 + 12;
function fit(): void {
  const container = row.value;
  const label = measure.value;
  // Not laid out (hidden, or no layout engine): keep the label.
  if (!container || !label || container.clientWidth === 0) return;
  const gap = Number.parseFloat(getComputedStyle(container).columnGap) || 0;
  let rest = 0;
  for (const child of container.children)
    if (
      child instanceof HTMLElement &&
      child !== label &&
      child.dataset.testid !== "live-context-start"
    )
      rest += child.getBoundingClientRect().width + gap;
  compact.value =
    rest + label.getBoundingClientRect().width + START_CHROME >
    container.clientWidth;
}
useResizeObserver(row, fit);
watch([startLabel, locale, engine], () => nextTick(fit));

const ICONS = {
  mic: { on: MicIcon, off: MicOffIcon },
  system: { on: Volume2Icon, off: VolumeOffIcon },
} as const;

const languageNames = computed(
  () =>
    new Intl.DisplayNames([uiLocale.value], {
      type: "language",
      languageDisplay: "standard",
      style: "short",
    }),
);
/** "Chinese (China)": in the menu and the button's tooltip and name. */
function languageName(option: string): string {
  return languageNames.value.of(option) ?? option;
}
function updateSources(value: unknown): void {
  if (!Array.isArray(value)) return;
  const next = LIVE_CONTEXT_SOURCES.filter((source) => value.includes(source));
  // The last source on stays on.
  if (next.length > 0) sources.value = next;
}

function updateLocale(value: unknown): void {
  if (typeof value === "string") locale.value = value;
}

function updateEngine(value: unknown): void {
  if (value === "octavo" || value === "device") engine.value = value;
}

const optionsLabel = computed(() =>
  engine.value === "octavo" ? OCTAVO_NAME : localeShortLabel(locale.value),
);
const optionsTitle = computed(() =>
  engine.value === "octavo"
    ? t("project.workbench.liveContext.engine.octavo")
    : `${t("project.workbench.liveContext.engine.device")} · ${languageName(locale.value)}`,
);

function updateTranslateTo(value: unknown): void {
  if (typeof value === "string") translateTo.value = value;
}

/** Speech already in the language to translate into: nothing to do. */
const sameLanguage = computed(
  () =>
    // Octavo hears for itself which language is spoken.
    engine.value === "device" &&
    sameWrittenLanguage(locale.value, translateTo.value),
);
const translateLabel = computed(() =>
  t("project.workbench.liveContext.translation.toggle", {
    language: languageName(translateTo.value),
  }),
);
const sameLanguageNote = computed(() =>
  t("project.workbench.liveContext.translation.sameLanguage", {
    language: languageName(translateTo.value),
  }),
);
</script>

<template>
  <div
    ref="row"
    class="relative flex min-w-0 items-center gap-1"
    data-testid="live-context-setup"
  >
    <!-- Start's label at its natural width, to know whether it fits. -->
    <span
      ref="measure"
      class="invisible absolute text-sm font-medium whitespace-nowrap"
      aria-hidden="true"
      >{{ startLabel }}</span
    >
    <ToggleGroup
      type="multiple"
      size="sm"
      :spacing="1"
      :model-value="sources"
      :disabled="disabled"
      :aria-label="t('project.workbench.liveContext.sources')"
      class="shrink-0"
      data-testid="live-context-sources"
      @update:model-value="updateSources"
    >
      <ToggleGroupItem
        v-for="source in LIVE_CONTEXT_SOURCES"
        :key="source"
        :value="source"
        :data-source="source"
        :aria-label="t(`project.workbench.liveContext.source.${source}`)"
        :title="t(`project.workbench.liveContext.source.${source}`)"
        class="text-muted-foreground aria-pressed:text-foreground data-[state=on]:text-foreground size-7 px-0"
      >
        <component
          :is="sources.includes(source) ? ICONS[source].on : ICONS[source].off"
          aria-hidden="true"
        />
      </ToggleGroupItem>
    </ToggleGroup>
    <!-- Translation of final segments; the language is in the menu. -->
    <Toggle
      v-model="translate"
      size="sm"
      class="text-muted-foreground data-[state=on]:bg-muted data-[state=on]:text-foreground size-7 shrink-0 px-0"
      :disabled="disabled"
      :aria-label="translateLabel"
      :aria-description="sameLanguage ? sameLanguageNote : undefined"
      :title="
        sameLanguage ? `${translateLabel}\n${sameLanguageNote}` : translateLabel
      "
      data-testid="live-context-translate"
      :data-same-language="sameLanguage || undefined"
    >
      <LanguagesIcon aria-hidden="true" />
    </Toggle>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="sm"
          class="shrink-0"
          :disabled="disabled"
          :aria-label="`${t('project.workbench.liveContext.options')}: ${optionsTitle}`"
          :title="optionsTitle"
          data-testid="live-context-options"
        >
          <span class="whitespace-nowrap" data-testid="live-context-language">{{
            optionsLabel
          }}</span>
          <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" class="w-64">
        <template v-if="signedIn || canSignIn">
          <DropdownMenuLabel>
            {{ t("project.workbench.liveContext.engine.label") }}
          </DropdownMenuLabel>
          <DropdownMenuRadioGroup
            :model-value="engine"
            @update:model-value="updateEngine"
          >
            <DropdownMenuRadioItem
              value="octavo"
              :disabled="!signedIn"
              data-engine="octavo"
            >
              <span class="flex flex-col">
                <span>{{
                  t("project.workbench.liveContext.engine.octavo")
                }}</span>
                <span class="text-muted-foreground text-xs font-normal">{{
                  t("project.workbench.liveContext.engine.octavoNote")
                }}</span>
              </span>
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="device" data-engine="device">
              <span class="flex flex-col">
                <span>{{
                  t("project.workbench.liveContext.engine.device")
                }}</span>
                <span class="text-muted-foreground text-xs font-normal">{{
                  t("project.workbench.liveContext.engine.deviceNote")
                }}</span>
              </span>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuItem
            v-if="!signedIn"
            data-testid="live-context-sign-in"
            @select="emit('signIn')"
          >
            <LogInIcon aria-hidden="true" />
            {{ t("project.workbench.liveContext.engine.signIn") }}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </template>
        <DropdownMenuLabel>
          {{
            t(
              engine === "octavo"
                ? "project.workbench.liveContext.engine.fallbackLanguage"
                : "project.workbench.liveContext.language",
            )
          }}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          :model-value="locale"
          @update:model-value="updateLocale"
        >
          <DropdownMenuRadioItem
            v-for="option in LIVE_CONTEXT_LOCALES"
            :key="option"
            :value="option"
            :data-locale="option"
          >
            {{ languageName(option) }}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger data-testid="live-context-translate-to">
            <LanguagesIcon aria-hidden="true" />
            <span class="flex-1">{{
              t("project.workbench.liveContext.translation.into")
            }}</span>
            <span class="text-muted-foreground text-xs font-normal">{{
              localeShortLabel(translateTo)
            }}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent class="w-56">
            <DropdownMenuRadioGroup
              :model-value="translateTo"
              @update:model-value="updateTranslateTo"
            >
              <DropdownMenuRadioItem
                v-for="option in LIVE_CONTEXT_TRANSLATION_LANGUAGES"
                :key="option"
                :value="option"
                :data-translate-to="option"
              >
                {{ languageName(option) }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <p
          v-if="sameLanguage"
          class="text-muted-foreground px-3 pt-1 pb-2 text-xs"
          data-testid="live-context-translate-same"
        >
          {{ sameLanguageNote }}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
    <Button
      size="sm"
      class="ml-auto shrink-0"
      :class="compact && 'size-7 p-0'"
      data-testid="live-context-start"
      :data-compact="compact || undefined"
      :title="startLabel"
      :disabled="disabled || sources.length === 0"
      @click="emit('start')"
    >
      <MicIcon data-icon="inline-start" aria-hidden="true" />
      <span :class="compact && 'sr-only'">{{ startLabel }}</span>
    </Button>
  </div>
</template>
