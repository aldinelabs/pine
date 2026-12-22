import {
  BrainCircuitIcon,
  ShieldCheckIcon,
  ShieldIcon,
  ShieldOffIcon,
} from "@lucide/vue";
import { computed, type Component } from "vue";
import { useI18n } from "vue-i18n";
import type { PineApprovalMode } from "@/shared/agent";

export interface ApprovalModeOption {
  value: PineApprovalMode;
  label: string;
  description: string;
  icon: Component;
}

export const approvalModeColorClasses: Record<PineApprovalMode, string> = {
  // Warning tone: manual supervision mode needs your attention, sitting
  // between the neutral Auto Approve and the destructive YOLO mode.
  "let-me-review": "text-warning",
  "auto-approve": "text-foreground",
  autonomous: "text-info",
  YOLO: "text-destructive",
};

/** The approval modes to choose from. The Assistant never runs in YOLO. */
export function useApprovalModes(isAssistant: () => boolean | undefined) {
  const { t } = useI18n();
  const all = computed<ApprovalModeOption[]>(() => [
    {
      value: "let-me-review",
      label: t("project.composer.approval.askForPermissionLabel"),
      description: t("project.composer.approval.askForPermission"),
      icon: ShieldIcon,
    },
    {
      value: "auto-approve",
      label: t("project.composer.approval.agentDecidesLabel"),
      description: t("project.composer.approval.agentDecides"),
      icon: ShieldCheckIcon,
    },
    {
      value: "autonomous",
      label: t("project.composer.approval.autonomousLabel"),
      description: t("project.composer.approval.autonomous"),
      icon: BrainCircuitIcon,
    },
    {
      value: "YOLO",
      label: t("project.composer.approval.yoloLabel"),
      description: t("project.composer.approval.yolo"),
      icon: ShieldOffIcon,
    },
  ]);
  return computed(() =>
    isAssistant()
      ? all.value.filter((option) => option.value !== "YOLO")
      : all.value,
  );
}
