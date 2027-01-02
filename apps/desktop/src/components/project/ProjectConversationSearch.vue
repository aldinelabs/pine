<script setup lang="ts">
import { ChevronDownIcon, SearchIcon, XIcon } from "@lucide/vue";
import { useDebounceFn } from "@vueuse/core";
import {
  computed,
  nextTick,
  ref,
  toRef,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { useTranscriptJump } from "@/composables/useTranscriptJump";
import {
  createConversationSearch,
  type ConversationMatch,
} from "@/lib/conversationSearch";
import type { PineTranscriptMessage } from "@/stores/session";

/**
 * Searches one conversation, whether or not its messages are loaded. The
 * matches are listed newest first, so those of older messages join at the
 * end as they load. Going to one folds the list, which then does not cover
 * it; Enter goes on to the next.
 */
const props = defineProps<{
  messages: readonly PineTranscriptMessage[];
  /** Older messages are not loaded yet. */
  hasEarlier: boolean;
  loadAll: () => Promise<void>;
  ensureMessageLoaded: (messageId: string) => Promise<void>;
  container: HTMLElement | null;
  /** The Orchestrator's conversation. */
  assistant?: boolean;
}>();
const emit = defineEmits<{
  close: [];
  navigationStateChange: [active: boolean];
}>();
const revealed = defineModel<{ key: string } | undefined>("revealed");

const PAGE = 50;
const { t } = useI18n();
const listId = useId();
const panel = useTemplateRef<HTMLElement>("panel");
const list = useTemplateRef<HTMLElement>("list");
const query = ref("");
/** What is searched: the query once typing rests. */
const settledQuery = ref("");
const settle = useDebounceFn(() => {
  settledQuery.value = query.value;
}, 120);
const isListOpen = ref(true);
const isLoading = ref(false);
const selectedKey = ref<string>();
const limit = ref(PAGE);

const search = createConversationSearch(props.assistant);
const results = computed(() => search(props.messages, settledQuery.value));
const matches = computed(() => results.value.matches);
const selectedIndex = computed(() =>
  Math.max(
    0,
    matches.value.findIndex(({ key }) => key === selectedKey.value),
  ),
);
const shownMatches = computed(() => matches.value.slice(0, limit.value));
const hasQuery = computed(() => settledQuery.value.trim() !== "");
const position = computed(() => {
  const total = `${matches.value.length}${results.value.isCut ? "+" : ""}`;
  return matches.value.length > 0
    ? `${selectedIndex.value + 1} / ${total}`
    : total;
});

const { jump, clear } = useTranscriptJump({
  container: toRef(props, "container"),
  revealed,
  ensureMessageLoaded: (messageId) => props.ensureMessageLoaded(messageId),
  onNavigating: (active) => emit("navigationStateChange", active),
});

watch(query, () => {
  isListOpen.value = true;
  void settle();
});
watch(settledQuery, () => {
  selectedKey.value = undefined;
  limit.value = PAGE;
  clear();
  if (list.value) list.value.scrollTop = 0;
});

// A conversation still opening says only later that it has older messages.
watch(
  () => hasQuery.value && props.hasEarlier,
  async (needed) => {
    if (!needed || isLoading.value) return;
    isLoading.value = true;
    try {
      await props.loadAll();
    } catch {
      // Says so itself; what is loaded can still be searched.
    } finally {
      isLoading.value = false;
    }
  },
  { immediate: true },
);

function optionId(index: number): string {
  return `${listId}-${index}`;
}

async function select(index: number): Promise<void> {
  const match = matches.value[index];
  if (!match) return;
  selectedKey.value = match.key;
  limit.value = Math.max(limit.value, index + PAGE / 2);
  await nextTick();
  document.getElementById(optionId(index))?.scrollIntoView?.({
    block: "nearest",
  });
}

function goTo(index: number): void {
  const match: ConversationMatch | undefined = matches.value[index];
  if (!match) return;
  void select(index);
  isListOpen.value = false;
  void jump(match, settledQuery.value);
}

/** From the folded list, on to the next match; past the end, around again. */
function confirm(backward: boolean): void {
  // Typed just now: the matches are still those of the text before.
  if (settledQuery.value !== query.value) {
    settledQuery.value = query.value;
    void nextTick(() => goTo(0));
    return;
  }
  const count = matches.value.length;
  if (count === 0) return;
  const step = isListOpen.value ? 0 : backward ? -1 : 1;
  goTo((selectedIndex.value + step + count) % count);
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("close");
  } else if (event.target instanceof HTMLInputElement) {
    if (event.key === "Enter") {
      event.preventDefault();
      confirm(event.shiftKey);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isListOpen.value) isListOpen.value = true;
      const index = selectedIndex.value + (event.key === "ArrowDown" ? 1 : -1);
      void select(Math.min(matches.value.length - 1, Math.max(0, index)));
    }
  }
}

function showMoreAtEnd(event: Event): void {
  const element = event.currentTarget as HTMLElement;
  if (
    limit.value < matches.value.length &&
    element.scrollHeight - element.scrollTop - element.clientHeight < 200
  )
    limit.value += PAGE;
}

function input(): HTMLInputElement | null {
  return panel.value?.querySelector("input") ?? null;
}

defineExpose({
  /** Ready to type a new search over the last one. */
  focus(): void {
    input()?.focus({ preventScroll: true });
    input()?.select();
  },
});
</script>

<template>
  <div
    ref="panel"
    role="search"
    data-slot="conversation-search"
    :aria-label="t('sessions.findAction')"
    class="absolute top-2 right-3 z-20 flex w-96 max-w-[calc(100%-1.5rem)] animate-in flex-col rounded-3xl bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-foreground/5 duration-100 fade-in-0 zoom-in-95 motion-reduce:animate-none dark:ring-foreground/10"
    @keydown="handleKeydown"
  >
    <InputGroup class="rounded-[calc(var(--radius-3xl)-0.375rem)]">
      <InputGroupAddon><SearchIcon aria-hidden="true" /></InputGroupAddon>
      <InputGroupInput
        v-model="query"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        :aria-label="t('sessions.findAction')"
        :placeholder="t('project.transcript.search.placeholder')"
        :aria-controls="listId"
        :aria-expanded="hasQuery && isListOpen"
        :aria-activedescendant="
          hasQuery && isListOpen && matches.length > 0
            ? optionId(selectedIndex)
            : undefined
        "
      />
      <InputGroupAddon align="inline-end" class="gap-0.5">
        <Spinner
          v-if="hasQuery && isLoading"
          :aria-label="t('project.transcript.search.loading')"
        />
        <InputGroupButton
          v-if="hasQuery"
          data-slot="conversation-search-position"
          class="tabular-nums"
          :aria-label="`${t('project.transcript.search.results')} ${position}`"
          :aria-expanded="isListOpen"
          :aria-controls="listId"
          @click="isListOpen = !isListOpen"
        >
          {{ position }}
          <ChevronDownIcon
            class="transition-transform"
            :class="isListOpen && 'rotate-180'"
            aria-hidden="true"
          />
        </InputGroupButton>
        <InputGroupButton
          size="icon-xs"
          :aria-label="t('common.close')"
          @click="emit('close')"
        >
          <XIcon aria-hidden="true" />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>

    <div
      v-if="hasQuery && isListOpen"
      :id="listId"
      ref="list"
      role="listbox"
      :aria-label="t('project.transcript.search.results')"
      class="mt-1.5 max-h-80 overflow-y-auto overscroll-contain rounded-[calc(var(--radius-3xl)-0.375rem)]"
      @scroll.passive="showMoreAtEnd"
      @mousedown.prevent
    >
      <div
        v-for="(match, index) in shownMatches"
        :id="optionId(index)"
        :key="match.key"
        role="option"
        data-slot="conversation-search-match"
        :aria-selected="index === selectedIndex"
        class="cursor-pointer rounded-[calc(var(--radius-3xl)-0.375rem)] px-3 py-2 text-sm hover:bg-muted/60 aria-selected:bg-muted"
        @click="goTo(index)"
      >
        <span class="block text-xs text-muted-foreground">{{
          match.role === "user"
            ? t("project.transcript.search.you")
            : t("project.transcript.search.pine")
        }}</span>
        <span class="line-clamp-2 break-words">
          <template v-if="match.before.trim()">…{{ match.before }}</template
          ><mark
            class="rounded-[3px] bg-primary/20 font-medium text-foreground"
            >{{ match.match }}</mark
          >{{ match.after }}
        </span>
      </div>
      <p
        v-if="matches.length === 0"
        role="status"
        class="px-3 py-6 text-center text-sm text-muted-foreground"
      >
        {{
          isLoading
            ? t("project.transcript.search.loading")
            : t("project.transcript.search.noResults")
        }}
      </p>
    </div>
  </div>
</template>
