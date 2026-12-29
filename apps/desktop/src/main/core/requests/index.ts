import type { PineCore } from "../pineCore";
import { registerAccountSyncRequests } from "./accountSync";
import { registerAldineAccountRequests } from "./aldineAccount";
import { registerAssistantRequests } from "./assistant";
import { registerAutomationRequests } from "./automations";
import { registerCloudFeatureRequests } from "./cloudFeatures";
import { registerDeviceLinkRequests } from "./deviceLinks";
import { registerFileRequests } from "./files";
import { registerMcpRequests } from "./mcp";
import { registerModelRequests } from "./models";
import { registerProjectRequests } from "./projects";
import { registerSessionRequests } from "./sessions";
import { registerSessionMoveRequests } from "./sessionMoves";
import { registerSettingsRequests } from "./settings";
import { registerSideChatRequests } from "./sideChats";
import { registerMemoryRequests } from "./memory";
import { registerSkillRequests } from "./skills";

/** Every request the desktop app and the browser interface share. */
export function registerCoreRequests(core: PineCore): void {
  registerSettingsRequests(core);
  registerModelRequests(core);
  registerAldineAccountRequests(core);
  registerCloudFeatureRequests(core);
  registerDeviceLinkRequests(core);
  registerAccountSyncRequests(core);
  registerProjectRequests(core);
  registerSessionRequests(core);
  registerSessionMoveRequests(core);
  registerSideChatRequests(core);
  registerFileRequests(core);
  registerSkillRequests(core);
  registerMemoryRequests(core);
  registerMcpRequests(core);
  registerAutomationRequests(core);
  registerAssistantRequests(core);
}
