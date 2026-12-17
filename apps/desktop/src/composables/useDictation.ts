import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type Ref,
} from "vue";
import {
  DictationText,
  type DictationEdit,
  type TextSelection,
} from "@/lib/dictationText";
import { randomId } from "@/lib/randomId";
import {
  canDictateIn,
  type DictationEvent,
  type DictationSegment,
} from "@/shared/dictation";
import { useDictationStore } from "@/stores/dictation";

export type DictationPhase =
  "idle" | "preparing" | "downloading" | "listening" | "finishing";

export interface DictationOptions {
  message: Ref<string>;
  textarea(): HTMLTextAreaElement | undefined;
  /** An input method is composing; the text box must not change under it. */
  isComposing: Readonly<Ref<boolean>>;
  /** Pine's interface language, which is the one transcribed. */
  locale: Readonly<Ref<string>>;
  onError(code: string): void;
}

/**
 * Dictates into a composer's text box: what is said appears as it is
 * transcribed, at the caret, and stays editable.
 */
export function useDictation(options: DictationOptions) {
  const store = useDictationStore();
  const phase = ref<DictationPhase>("idle");
  const downloadProgress = ref(0);
  /** The microphone's RMS level, 0–1. */
  const level = ref(0);
  const available = computed(
    () => store.available && canDictateIn(options.locale.value),
  );
  const isActive = computed(() => phase.value !== "idle");
  /** The part of the message that is not final yet. */
  const draft = ref<TextSelection | null>(null);

  let id: string | undefined;
  let text: DictationText | undefined;
  /** Segments heard while an input method was composing. */
  let held: DictationSegment[] = [];
  let unsubscribe: (() => void) | undefined;
  let settle: ((completed: boolean) => void) | undefined;
  let finishing: Promise<boolean> | undefined;

  onMounted(() => void store.load());

  // Before the next segment is written, so it lands in the edited message.
  // What dictation itself wrote comes back unchanged and is no edit.
  watch(
    options.message,
    (value) => {
      text?.edited(value);
      draft.value = text?.draft ?? null;
    },
    { flush: "sync" },
  );
  watch(options.isComposing, (composing) => {
    // The text box reports the composed text first.
    if (!composing) void nextTick(writeHeld);
  });

  /** The text box's selection, or the message's end when it has no focus. */
  function selection(): TextSelection {
    const textarea = options.textarea();
    if (textarea && document.activeElement === textarea)
      return { start: textarea.selectionStart, end: textarea.selectionEnd };
    const end = options.message.value.length;
    return { start: end, end };
  }

  /**
   * Several segments can arrive before the text box shows the first, so the
   * caret is followed here until it has.
   */
  let pendingSelection: TextSelection | undefined;

  function write(segment: DictationSegment): void {
    const from = pendingSelection ?? selection();
    const edit: DictationEdit | null = text?.apply(segment, from) ?? null;
    // Also when only its being final changed.
    draft.value = text?.draft ?? null;
    if (!edit) return;
    options.message.value = edit.text;
    pendingSelection = edit.moveSelection(from);
    void nextTick(() => {
      const target = pendingSelection;
      pendingSelection = undefined;
      const textarea = options.textarea();
      if (!target || !textarea || document.activeElement !== textarea) return;
      textarea.setSelectionRange(target.start, target.end);
      if (target.end === textarea.value.length)
        textarea.scrollTop = textarea.scrollHeight;
    });
  }

  function writeHeld(): void {
    const segments = held;
    held = [];
    for (const segment of segments) write(segment);
    // Dictation ended while the input method was still composing.
    if (!id) {
      text = undefined;
      draft.value = null;
    }
  }

  function handle(event: DictationEvent): void {
    if (event.id !== id) return;
    switch (event.kind) {
      case "state":
        if (phase.value === "finishing") return;
        phase.value = event.state;
        downloadProgress.value = event.progress ?? 0;
        return;
      case "level":
        level.value = event.level;
        return;
      case "segment":
        if (options.isComposing.value) {
          held = held.filter((segment) => segment.id !== event.segment.id);
          held.push(event.segment);
        } else write(event.segment);
        return;
      case "ended":
        if (!options.isComposing.value) writeHeld();
        end(event.error === undefined);
        if (event.error !== undefined) options.onError(event.error);
    }
  }

  function end(completed: boolean): void {
    unsubscribe?.();
    unsubscribe = undefined;
    id = undefined;
    if (held.length === 0) text = undefined;
    draft.value = null;
    phase.value = "idle";
    level.value = 0;
    finishing = undefined;
    settle?.(completed);
    settle = undefined;
  }

  async function start(): Promise<void> {
    const api = window.pine?.dictation;
    if (!api || !available.value || isActive.value) return;
    const current = randomId();
    id = current;
    held = [];
    text = new DictationText(options.message.value);
    phase.value = "preparing";
    downloadProgress.value = 0;
    unsubscribe = api.subscribe(handle);
    // Enter sends and Esc stops from the text box, so typing goes on there.
    options.textarea()?.focus({ preventScroll: true });
    try {
      await api.start({ id: current, locale: options.locale.value });
    } catch {
      if (id !== current) return;
      end(false);
      options.onError("start_failed");
    }
  }

  /**
   * Stops listening and waits for the last words. False when dictation was
   * dropped or failed meanwhile, so a message waiting on it is not sent.
   */
  function finish(): Promise<boolean> {
    if (finishing) return finishing;
    const current = id;
    if (!current) return Promise.resolve(true);
    if (phase.value !== "listening") {
      // Not listening yet: there are no words to wait for.
      cancel();
      return Promise.resolve(true);
    }
    phase.value = "finishing";
    level.value = 0;
    finishing = new Promise<boolean>((resolve) => (settle = resolve));
    const result = finishing;
    window.pine.dictation?.stop(current).catch(() => {
      if (id === current) end(false);
    });
    return result;
  }

  /** Stops at once; what was transcribed stays in the message. */
  function cancel(): void {
    const current = id;
    if (!current) return;
    held = [];
    end(false);
    window.pine.dictation?.cancel(current).catch(() => {
      // The helper also goes when the window does.
    });
  }

  onBeforeUnmount(cancel);

  return {
    available,
    phase,
    isActive,
    downloadProgress,
    level,
    draft,
    start,
    finish,
    cancel,
  };
}
