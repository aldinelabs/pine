import { vi } from "vitest";
import type { AgentHost } from "../agentProcessHost";
import type { PineSessionSummary } from "../../shared/sessions";

export function createAgentHost(sessionSummary: PineSessionSummary): AgentHost {
  return {
    abort: vi.fn().mockResolvedValue({ aborted: false }),
    compact: vi.fn().mockResolvedValue({ compacted: true }),
    dequeueSteering: vi.fn().mockResolvedValue({ removed: false }),
    sendSteeringNow: vi.fn().mockResolvedValue({ sent: false }),
    retry: vi.fn(),
    createSession: vi.fn().mockResolvedValue({ session: sessionSummary }),
    disposeSession: vi.fn().mockResolvedValue({ disposed: true }),
    addCustomModel: vi.fn().mockResolvedValue({ models: [], providers: [] }),
    updateCustomModel: vi.fn().mockResolvedValue({ models: [], providers: [] }),
    deleteCustomModel: vi.fn().mockResolvedValue({ models: [], providers: [] }),
    updateCustomProvider: vi
      .fn()
      .mockResolvedValue({ models: [], providers: [] }),
    deleteCustomProvider: vi
      .fn()
      .mockResolvedValue({ models: [], providers: [] }),
    getModelCatalog: vi.fn().mockResolvedValue({ models: [], providers: [] }),
    getPiProvidersStatus: vi.fn(),
    syncPiProviders: vi.fn(),
    discoverOctavoModels: vi.fn().mockResolvedValue({ connected: false }),
    refreshModelCatalog: vi
      .fn()
      .mockResolvedValue({ models: [], providers: [] }),
    loginProvider: vi.fn().mockResolvedValue({ credentialType: "api_key" }),
    respondToProviderAuth: vi.fn().mockResolvedValue({ accepted: true }),
    cancelProviderAuth: vi.fn().mockResolvedValue({ cancelled: true }),
    logoutProvider: vi.fn().mockResolvedValue({ disposed: true }),
    selectModel: vi.fn().mockResolvedValue({ disposed: true }),
    selectDefaultModel: vi.fn().mockResolvedValue({ updated: true }),
    selectUtilityModel: vi.fn().mockResolvedValue({ updated: true }),
    selectApprovalModel: vi.fn().mockResolvedValue({ updated: true }),
    selectPromptRewriteModel: vi.fn().mockResolvedValue({ updated: true }),
    selectLiveTranslationModel: vi.fn().mockResolvedValue({ updated: true }),
    translateLiveContext: vi.fn().mockResolvedValue({ translations: [] }),
    rewritePrompt: vi.fn().mockResolvedValue({ prompt: "" }),
    suggestReply: vi.fn().mockResolvedValue({ suggestions: [] }),
    cancelReplySuggestion: vi.fn().mockResolvedValue({ cancelled: true }),
    selectVideoModel: vi.fn(),
    selectImageModel: vi.fn().mockResolvedValue({ updated: true }),
    setWebService: vi.fn().mockResolvedValue({ updated: true }),
    setContextCompactionStrategy: vi.fn().mockResolvedValue({ updated: true }),
    setContextCompactionRoute: vi.fn().mockResolvedValue({ updated: true }),
    openSession: vi.fn().mockResolvedValue({ session: sessionSummary }),
    openSideChat: vi.fn().mockResolvedValue({
      session: { ...sessionSummary, id: "side-chat" },
      parentSessionId: sessionSummary.id,
      messages: [],
    }),
    prompt: vi.fn().mockResolvedValue({
      accepted: true,
      session: { ...sessionSummary, messageCount: 2 },
    }),
    mutateSession: vi
      .fn()
      .mockImplementation((_sessionId, mutators) =>
        Promise.resolve({ applied: mutators }),
      ),
    deliverSessionUpdates: vi.fn().mockResolvedValue({ delivered: false }),
    notifySession: vi.fn().mockResolvedValue({ delivered: true }),
    setSessionCompactionStrategy: vi
      .fn()
      .mockImplementation((sessionId, strategy) =>
        Promise.resolve({
          session: {
            ...sessionSummary,
            id: sessionId,
            ...(strategy ? { compactionStrategy: strategy } : {}),
          },
        }),
      ),
    deleteTurn: vi
      .fn()
      .mockImplementation((sessionId) =>
        Promise.resolve({ session: { ...sessionSummary, id: sessionId } }),
      ),
    renameSession: vi.fn().mockImplementation((sessionId, name) =>
      Promise.resolve({
        session: { ...sessionSummary, id: sessionId, name },
      }),
    ),
    replyTitleSuggestion: vi
      .fn()
      .mockImplementation((sessionId) =>
        Promise.resolve({ session: { ...sessionSummary, id: sessionId } }),
      ),
    setReplySuggestion: vi.fn().mockImplementation((sessionId, suggestion) =>
      Promise.resolve({
        session: {
          ...sessionSummary,
          id: sessionId,
          ...(suggestion ? { replySuggestion: suggestion } : {}),
        },
      }),
    ),
    prepareOctavo: vi.fn().mockResolvedValue({ prepared: false }),
    respondApproval: vi.fn(),
    respondQuestionnaire: vi.fn(),
    setApprovalMode: vi.fn().mockResolvedValue({ updated: true }),
    subscribe: vi.fn().mockReturnValue(() => undefined),
  };
}
