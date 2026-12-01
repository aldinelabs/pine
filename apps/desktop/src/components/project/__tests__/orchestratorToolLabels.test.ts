import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { ASSISTANT_TOOL_NAMES } from "@/agent/assistant/tools";
import { SUBMIT_SESSION_SUMMARY_TOOL_NAME } from "@/agent/runtime/session-summary";
import type { PineToolCall } from "@/shared/sessions";
import ProjectToolCallMarker from "../ProjectToolCallMarker.vue";
import { toolKind } from "../toolKinds";

/** Only runs inside a compaction, never in front of the user. */
const UNSHOWN = new Set<string>([SUBMIT_SESSION_SUMMARY_TOOL_NAME]);

function label(name: string, status: PineToolCall["status"]): string {
  return mount(ProjectToolCallMarker, {
    props: {
      labelOnly: true,
      toolCall: { id: name, name, status, input: {} },
    },
    global: { plugins: [createAppI18n("zh-CN"), createPinia()] },
  }).text();
}

describe("the Orchestrator's tools", () => {
  it.each(ASSISTANT_TOOL_NAMES.filter((name) => !UNSHOWN.has(name)))(
    "%s has a marker of its own",
    (name) => {
      expect(toolKind(name)).not.toBe("generic");
      for (const status of ["running", "complete", "error"] as const) {
        const text = label(name, status);
        expect(text).not.toContain(name);
        expect(text).not.toMatch(/project\.transcript/);
      }
    },
  );
});
