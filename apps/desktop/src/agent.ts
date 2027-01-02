import type {
  AgentWorkerInbound,
  AgentWorkerMessage,
  AgentWorkerRequest,
  AgentWorkerResult,
} from "./agent/protocol";
import { connectParentPort } from "./agent/parentPort";
import { applyNetworkProxy } from "./agent/networkProxy";
import { toErrorMessage } from "./agent/protocol";
import { PineAgentRuntime } from "./agent/runtime";
import { AccessTokenRequests } from "./agent/accessTokenRequests";
import { SystemProxyRequests } from "./agent/systemProxyRequests";
import { TrialRequests } from "./agent/trialRequests";

const parentPort = connectParentPort();

const accessTokens = new AccessTokenRequests((message) =>
  parentPort.postMessage(message),
);
const systemProxies = new SystemProxyRequests((message) =>
  parentPort.postMessage(message),
);
const trials = new TrialRequests((message) => parentPort.postMessage(message));
const runtime = new PineAgentRuntime({
  emit: (event) => parentPort.postMessage({ type: "event", event }),
  requestAccessToken: (rejected) => accessTokens.request(rejected),
  beginTrial: trials.request,
  onOctavoNotice: (notice) =>
    parentPort.postMessage({ type: "octavo-notice", notice }),
});

async function handleRequest(request: AgentWorkerRequest): Promise<void> {
  let result: AgentWorkerResult;
  switch (request.type) {
    case "session:create":
      result = await runtime.createSession(request.location);
      break;
    case "session:open":
      result = await runtime.openSession(request.location, request.sessionFile);
      break;
    case "side-chat:open":
      result = await runtime.openSideChat(request);
      break;
    case "session:prompt":
      result = await runtime.prompt(
        request.sessionId,
        request.message,
        request.streamingBehavior,
        request.attachedPaths,
        request.approvalMode,
        request.locale,
        request.rewrite,
        request.channel,
      );
      break;
    case "session:retry":
      result = runtime.retry(
        request.sessionId,
        request.approvalMode,
        request.locale,
        request.channel,
      );
      break;
    case "session:delete-turn":
      result = runtime.deleteTurn(request.sessionId, request.target);
      break;
    case "session:mutate":
      result = await runtime.mutateSession(request.sessionId, request.mutators);
      break;
    case "session:abort":
      result = await runtime.abort(request.sessionId);
      break;
    case "session:compact":
      result = await runtime.compact(request.sessionId, request.focus);
      break;
    case "session:dequeue-steering":
      result = await runtime.dequeueSteering(
        request.sessionId,
        request.message,
      );
      break;
    case "session:send-steering-now":
      result = await runtime.sendSteeringNow(
        request.sessionId,
        request.message,
      );
      break;
    case "session:set-approval-mode":
      result = runtime.setSessionApprovalMode(
        request.sessionId,
        request.approvalMode,
      );
      break;
    case "session:revoke-folder-access":
      result = runtime.revokeFolderAccess(request.sessionId, request.path);
      break;
    case "session:rename":
      result = runtime.renameSession(
        request.sessionId,
        request.name,
        request.by,
      );
      break;
    case "session:reply-title-suggestion":
      result = runtime.replyTitleSuggestion(request.sessionId, request.reply);
      break;
    case "session:set-reply-suggestion":
      result = runtime.setReplySuggestion(
        request.sessionId,
        request.suggestion,
      );
      break;
    case "session:notify":
      result = await runtime.notifySession(
        request.sessionId,
        request.notice,
        request.content,
        request.triggerTurn ?? true,
      );
      break;
    case "session:deliver-updates":
      result = await runtime.deliverSessionUpdates(request.sessionId);
      break;
    case "session:dispose":
      result = await runtime.disposeSession(request.sessionId);
      break;
    case "mcp:reload":
      result = await runtime.reloadMcp(request.sessionId);
      break;
    case "mcp:status":
      result = runtime.getMcpStatus(request.sessionId);
      break;
    case "background:list":
      result = runtime.listBackgroundTasks(request.sessionId);
      break;
    case "background:stop":
      result = await runtime.stopBackgroundTask(
        request.sessionId,
        request.taskId,
      );
      break;
    case "background:output":
      result = await runtime.readBackgroundTaskOutput(
        request.sessionId,
        request.taskId,
        request.maxBytes,
      );
      break;
    case "models:catalog":
      result = await runtime.getModelCatalog(request.agentDir);
      break;
    case "models:refresh-catalog":
      result = await runtime.refreshModelCatalog(request.agentDir);
      break;
    case "pi-providers:status":
      result = await runtime.getPiProvidersStatus(request.agentDir);
      break;
    case "pi-providers:sync":
      result = await runtime.syncPiProviders(request.agentDir);
      break;
    case "octavo:discover-models":
      result = await runtime.discoverOctavoModels(request.agentDir);
      break;
    case "models:add-custom":
      result = await runtime.addCustomModel(request.agentDir, request);
      break;
    case "models:update-custom":
      result = await runtime.updateCustomModel(request.agentDir, request);
      break;
    case "models:delete-custom":
      result = await runtime.deleteCustomModel(request.agentDir, request);
      break;
    case "providers:update-custom":
      result = await runtime.updateCustomProvider(request.agentDir, request);
      break;
    case "providers:delete-custom":
      result = await runtime.deleteCustomProvider(request.agentDir, request);
      break;
    case "provider:login":
      result = await runtime.loginProvider(
        request.agentDir,
        request.loginId,
        request.providerId,
        request.authType,
      );
      break;
    case "provider:auth-response":
      result = runtime.respondToProviderAuth(
        request.loginId,
        request.promptId,
        request.value,
      );
      break;
    case "provider:auth-cancel":
      result = runtime.cancelProviderAuth(request.loginId);
      break;
    case "provider:logout":
      result = await runtime.logoutProvider(
        request.agentDir,
        request.providerId,
      );
      break;
    case "models:select":
      result = await runtime.selectModel(
        request.agentDir,
        request.providerId,
        request.modelId,
        request.thinkingLevel,
        request.sessionId,
        request.transient === true,
      );
      break;
    case "models:select-default":
      result = await runtime.selectDefaultModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "models:select-utility":
      result = await runtime.selectUtilityModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "models:select-approval":
      result = await runtime.selectApprovalModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "models:select-prompt-rewrite":
      result = await runtime.selectPromptRewriteModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "models:select-live-translation":
      result = await runtime.selectLiveTranslationModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "live-context:translate":
      result = await runtime.translateLiveContext(
        request.agentDir,
        request.request,
      );
      break;
    case "prompts:suggest-reply":
      result = await runtime.suggestReply(
        request.agentDir,
        request.context,
        request.stream,
        request.styleSamples,
      );
      break;
    case "prompts:cancel-suggest-reply":
      result = runtime.cancelReplySuggestion(request.requestId);
      break;
    case "prompts:rewrite":
      result = await runtime.rewritePrompt(
        request.agentDir,
        request.prompt,
        request.context,
      );
      break;
    case "models:select-image":
      result = await runtime.selectImageModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "models:select-video":
      result = await runtime.selectVideoModel(
        request.agentDir,
        request.selection,
      );
      break;
    case "runtime:dispose":
      result = await runtime.dispose();
      break;
    case "runtime:set-web-service":
      result = runtime.setWebService(request.webService);
      break;
    case "runtime:set-octavo-account":
      result = await runtime.setOctavoAccount(request.account);
      break;
    case "runtime:prepare-octavo":
      result = await runtime.prepareOctavo();
      break;
    case "runtime:set-connection-reports":
      result = await runtime.setConnectionReports(request.file);
      break;
    case "runtime:set-account-flags":
      result = await runtime.setAccountFlags(request.flags);
      break;
    case "runtime:set-octavo-usage":
      result = runtime.setOctavoUsage(request.usage);
      break;
    case "runtime:set-octavo-plans":
      result = runtime.setOctavoPlans(request.plans);
      break;
    case "runtime:set-context-compaction-strategy":
      result = runtime.setContextCompactionStrategy(request.strategy);
      break;
    case "runtime:set-context-compaction-route":
      result = runtime.setContextCompactionRoute(request.route);
      break;
    case "runtime:set-network-proxy":
      applyNetworkProxy(
        request.settings,
        request.hasSystemProxy ? systemProxies.request : undefined,
      );
      result = { updated: true };
      break;
  }

  parentPort.postMessage({
    type: "response",
    id: request.id,
    ok: true,
    result,
  } satisfies AgentWorkerMessage);
}

parentPort.onMessage((message) => {
  const inbound = message as AgentWorkerInbound;
  // Approval decisions from the renderer ride a dedicated inbound message;
  // they resolve pending gate promises instead of being handled as requests.
  if (inbound.type === "approval:response") {
    runtime.resolveApproval(inbound.requestId, inbound.decision);
    return;
  }
  if (inbound.type === "host:response") {
    const { requestId, ...reply } = inbound;
    runtime.resolveHostRequest(requestId, reply);
    return;
  }
  if (inbound.type === "access-token:response") {
    const { requestId, ...reply } = inbound;
    accessTokens.resolve(requestId, reply);
    return;
  }
  if (inbound.type === "trial:response") {
    trials.resolve(inbound.requestId);
    return;
  }
  if (inbound.type === "system-proxy:response") {
    systemProxies.resolve(inbound.requestId, inbound.proxies);
    return;
  }
  if (inbound.type === "questionnaire:response") {
    runtime.resolveQuestionnaire(inbound.requestId, inbound.submission);
    return;
  }
  const request = inbound;
  void handleRequest(request).catch((error: unknown) => {
    parentPort.postMessage({
      type: "response",
      id: request.id,
      ok: false,
      error: { message: toErrorMessage(error) },
    } satisfies AgentWorkerMessage);
  });
});

parentPort.postMessage({ type: "ready" } satisfies AgentWorkerMessage);
