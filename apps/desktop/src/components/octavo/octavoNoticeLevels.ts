import { CircleAlertIcon, InfoIcon, TriangleAlertIcon } from "@lucide/vue";

/** How each level of a notice from Octavo looks. */
export const OCTAVO_NOTICE_LEVELS = {
  info: { icon: InfoIcon, tone: undefined, media: "" },
  warning: {
    icon: TriangleAlertIcon,
    tone: "warning",
    media: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  error: {
    icon: CircleAlertIcon,
    tone: "danger",
    media: "bg-destructive/10 text-destructive",
  },
} as const;
