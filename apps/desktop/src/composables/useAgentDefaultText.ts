import { useI18n } from "vue-i18n";
import type { AgentDefaultId, AgentDefaultValue } from "@/shared/agentDefaults";
import { syncedSettingLabel } from "@/shared/syncedSettings";

const VALUES: Readonly<Record<string, string>> = {
  "approvalStrategy.model": "preferences.autoApprovalModel",
  "approvalStrategy.decisions": "preferences.autoApprovalDecisions",
  "contextCompactionStrategy.passive": "preferences.contextCompactionPassive",
  "contextCompactionStrategy.recommended":
    "preferences.contextCompactionRecommended",
  "contextCompactionRoute.model": "preferences.contextCompactionRouteModel",
  "contextCompactionRoute.semantic":
    "preferences.contextCompactionRouteSemantic",
};

/** A setting that Aldine sends defaults for, and its values, as Settings names them. */
export function useAgentDefaultText() {
  const { t } = useI18n();
  function labelOf(id: AgentDefaultId): string {
    const key = syncedSettingLabel(
      id === "approvalStrategy" ? "autoApproval" : id,
    );
    return key ? t(key) : id;
  }
  function textOf(id: AgentDefaultId, value: AgentDefaultValue): string {
    if (typeof value === "boolean")
      return t(value ? "agentDefaults.on" : "agentDefaults.off");
    const key = VALUES[`${id}.${value}`];
    return key ? t(key) : value;
  }
  return { labelOf, textOf };
}
