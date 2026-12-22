<script setup lang="ts">
import { onBeforeUnmount, type HTMLAttributes } from "vue";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * A hint: a tinted bar with an icon, a line of text and small buttons, set
 * into the interface where it belongs.
 *
 * It folds in and out like the session list's rows (`useListFold`): height,
 * spacing and opacity, so what is around it follows. A hint that mounts with
 * its surroundings (a new card, a transcript page, a row scrolled back in)
 * just shows, the surroundings bringing their own motion.
 */
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  shown: boolean;
  /** Added to interface already on screen, so it folds in. */
  appear?: boolean;
  /** What it is about: something to watch out for, or something serious. */
  tone?: "warning" | "danger";
  class?: HTMLAttributes["class"];
}>();

const TONES = {
  warning:
    "bg-amber-500/10 dark:bg-amber-400/15 [&_[data-slot=hint-icon]]:text-amber-600 dark:[&_[data-slot=hint-icon]]:text-amber-400",
  danger:
    "bg-destructive/10 dark:bg-destructive/20 [&_[data-slot=hint-icon]]:text-destructive",
};

const running = new Map<Element, Animation>();

/**
 * Spacing the hint folds to: its own margins go, and so does the parent's
 * gap on one side, so it takes no room at all.
 */
function foldedMargins(element: HTMLElement): {
  marginTop: string;
  marginBottom: string;
} {
  const none = { marginTop: "0px", marginBottom: "0px" };
  const parent = element.parentElement;
  if (!parent) return none;
  const style = getComputedStyle(parent);
  const stacked =
    style.display.includes("grid") ||
    (style.display.includes("flex") &&
      style.flexDirection.startsWith("column"));
  const gap = Number.parseFloat(style.rowGap);
  if (!stacked || !(gap > 0)) return none;
  if (element.previousElementSibling)
    return { ...none, marginTop: `-${gap}px` };
  if (element.nextElementSibling) return { ...none, marginBottom: `-${gap}px` };
  return none;
}

function fold(element: Element, motion: "in" | "out", done: () => void) {
  if (
    !(element instanceof HTMLElement) ||
    prefersReducedMotion() ||
    typeof element.animate !== "function"
  ) {
    done();
    return;
  }
  // One still folding is measured unfolded.
  running.get(element)?.cancel();
  // Every value is read before the animation starts: one layout.
  const style = getComputedStyle(element);
  const unfolded = {
    height: `${element.offsetHeight}px`,
    paddingTop: style.paddingTop,
    paddingBottom: style.paddingBottom,
    marginTop: style.marginTop,
    marginBottom: style.marginBottom,
    opacity: 1,
  };
  const folded = {
    height: "0px",
    paddingTop: "0px",
    paddingBottom: "0px",
    ...foldedMargins(element),
    opacity: 0,
  };
  element.style.overflow = "hidden";
  // A leaving hint cannot be clicked again.
  if (motion === "out") element.inert = true;
  const animation = element.animate(
    motion === "in" ? [folded, unfolded] : [unfolded, folded],
    {
      duration: DURATION_MS,
      easing: EASE_OUT_EXPO,
      fill: motion === "out" ? "forwards" : "none",
    },
  );
  running.set(element, animation);
  const settle = () => {
    if (running.get(element) === animation) running.delete(element);
    element.style.overflow = "";
    done();
  };
  animation.onfinish = settle;
  // A newer fold or unmounting cancels it; Vue ignores a repeated `done`.
  animation.oncancel = settle;
}

function cancelFold(element: Element): void {
  running.get(element)?.cancel();
  if (element instanceof HTMLElement) element.inert = false;
}

// Unmounted mid-fold, a leaving hint is removed now rather than left behind.
onBeforeUnmount(() => {
  for (const animation of [...running.values()]) animation.cancel();
});
</script>

<template>
  <Transition
    :css="false"
    :appear="appear"
    @enter="(element, done) => fold(element, 'in', done)"
    @enter-cancelled="cancelFold"
    @leave="(element, done) => fold(element, 'out', done)"
    @leave-cancelled="cancelFold"
  >
    <div
      v-if="shown"
      role="note"
      v-bind="$attrs"
      :class="
        cn(
          'bg-muted text-foreground flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl py-2 ps-3 pe-2 text-sm text-pretty [line-break:strict]',
          props.tone && TONES[props.tone],
          props.class,
        )
      "
    >
      <span class="flex min-w-0 flex-[1_1_12rem] items-start gap-2">
        <span
          data-slot="hint-icon"
          class="text-muted-foreground mt-0.5 shrink-0 [&_svg]:size-4"
          aria-hidden="true"
        >
          <slot name="icon" />
        </span>
        <span><slot /></span>
      </span>
      <span class="ms-auto flex shrink-0 flex-wrap items-center gap-1">
        <slot name="actions" />
      </span>
    </div>
  </Transition>
</template>
