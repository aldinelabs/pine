import {
  ADD_CUSTOM_MODEL_CHANNEL,
  CANCEL_PROVIDER_AUTH_CHANNEL,
  DELETE_CUSTOM_MODEL_CHANNEL,
  DELETE_CUSTOM_PROVIDER_CHANNEL,
  GET_MODEL_CATALOG_CHANNEL,
  LOGIN_PROVIDER_CHANNEL,
  LOGOUT_PROVIDER_CHANNEL,
  LOOKUP_MODEL_METADATA_CHANNEL,
  REFRESH_MODEL_CATALOG_CHANNEL,
  RESPOND_PROVIDER_AUTH_CHANNEL,
  SELECT_IMAGE_MODEL_CHANNEL,
  SELECT_VIDEO_MODEL_CHANNEL,
  SELECT_MODEL_CHANNEL,
  SELECT_APPROVAL_MODEL_CHANNEL,
  SELECT_PROMPT_REWRITE_MODEL_CHANNEL,
  GET_MODEL_PICKS_CHANNEL,
  RESTORE_MODEL_PICKS_CHANNEL,
  type PineModelPicks,
  SELECT_LIVE_TRANSLATION_MODEL_CHANNEL,
  SELECT_UTILITY_MODEL_CHANNEL,
  SELECT_DEFAULT_MODEL_CHANNEL,
  UPDATE_CUSTOM_MODEL_CHANNEL,
  UPDATE_CUSTOM_PROVIDER_CHANNEL,
  type AddCustomModelRequest,
  type DeleteCustomModelRequest,
  type DeleteCustomProviderRequest,
  type LookupModelMetadataRequest,
  type PineModelCatalog,
  type PineModelMetadata,
  type ProviderLoginResult,
  type UpdateCustomModelRequest,
  type UpdateCustomProviderRequest,
} from "../../../shared/models";
import {
  REWRITE_PROMPT_CHANNEL,
  SUGGEST_REPLY_CHANNEL,
  CANCEL_REPLY_SUGGESTION_CHANNEL,
  type RewritePromptResult,
  type SuggestReplyResult,
} from "../../../shared/promptRewrite";
import {
  DISCOVER_OCTAVO_MODELS_CHANNEL,
  PREPARE_OCTAVO_CHANNEL,
  type DiscoverOctavoModelsResult,
} from "../../../shared/octavo";
import { readModelPicks, restoreModelPicks } from "../../../agent/pineSettings";
import type { PineCore } from "../pineCore";
import {
  AddCustomModelRequestSchema,
  DeleteCustomModelRequestSchema,
  DeleteCustomProviderRequestSchema,
  LoginProviderRequestSchema,
  LookupModelMetadataRequestSchema,
  ProviderAuthLoginIdSchema,
  ProviderAuthResponseRequestSchema,
  ProviderIdSchema,
  SelectImageModelRequestSchema,
  SelectVideoModelRequestSchema,
  SelectModelRequestSchema,
  SelectApprovalModelRequestSchema,
  SelectPromptRewriteModelRequestSchema,
  RestoreModelPicksRequestSchema,
  SelectLiveTranslationModelRequestSchema,
  RewritePromptRequestSchema,
  SuggestReplyRequestSchema,
  CancelReplySuggestionRequestSchema,
  SelectUtilityModelRequestSchema,
  SelectDefaultModelRequestSchema,
  UpdateCustomModelRequestSchema,
  UpdateCustomProviderRequestSchema,
} from "../requestSchemas";
import { readRecentPrompts, RecentPromptBatch } from "../../recentPrompts";

export function registerModelRequests(core: PineCore): void {
  function requireLoginOwner(loginId: string, clientId: number): void {
    if (core.providerLoginOwners.get(loginId) !== clientId)
      throw new Error("Provider login does not belong to this window.");
  }

  core.handle(GET_MODEL_CATALOG_CHANNEL, (): Promise<PineModelCatalog> =>
    core.runtimes.getModelCatalog(),
  );

  core.handle(REFRESH_MODEL_CATALOG_CHANNEL, (): Promise<PineModelCatalog> =>
    core.runtimes.refreshModelCatalog(),
  );

  core.handle(
    DISCOVER_OCTAVO_MODELS_CHANNEL,
    (): Promise<DiscoverOctavoModelsResult> =>
      core.runtimes.discoverOctavoModels(),
  );

  core.handle(PREPARE_OCTAVO_CHANNEL, () => core.runtimes.prepareOctavo());

  core.handle(
    LOOKUP_MODEL_METADATA_CHANNEL,
    async (_context, request: unknown): Promise<PineModelMetadata> =>
      core.modelMetadata.lookup(
        LookupModelMetadataRequestSchema.parse(
          request,
        ) satisfies LookupModelMetadataRequest,
      ),
  );

  core.handle(
    ADD_CUSTOM_MODEL_CHANNEL,
    async (_context, request: unknown): Promise<PineModelCatalog> =>
      core.runtimes.addCustomModel(
        AddCustomModelRequestSchema.parse(
          request,
        ) satisfies AddCustomModelRequest,
      ),
  );

  core.handle(
    UPDATE_CUSTOM_MODEL_CHANNEL,
    async (_context, request: unknown): Promise<PineModelCatalog> =>
      core.runtimes.updateCustomModel(
        UpdateCustomModelRequestSchema.parse(
          request,
        ) satisfies UpdateCustomModelRequest,
      ),
  );

  core.handle(
    DELETE_CUSTOM_MODEL_CHANNEL,
    async (_context, request: unknown): Promise<PineModelCatalog> =>
      core.runtimes.deleteCustomModel(
        DeleteCustomModelRequestSchema.parse(
          request,
        ) satisfies DeleteCustomModelRequest,
      ),
  );

  core.handle(
    UPDATE_CUSTOM_PROVIDER_CHANNEL,
    async (_context, request: unknown): Promise<PineModelCatalog> =>
      core.runtimes.updateCustomProvider(
        UpdateCustomProviderRequestSchema.parse(
          request,
        ) satisfies UpdateCustomProviderRequest,
      ),
  );

  core.handle(
    DELETE_CUSTOM_PROVIDER_CHANNEL,
    async (_context, request: unknown): Promise<PineModelCatalog> =>
      core.runtimes.deleteCustomProvider(
        DeleteCustomProviderRequestSchema.parse(
          request,
        ) satisfies DeleteCustomProviderRequest,
      ),
  );

  core.handle(
    LOGIN_PROVIDER_CHANNEL,
    async (context, request: unknown): Promise<ProviderLoginResult> => {
      const parsed = LoginProviderRequestSchema.parse(request);
      core.providerLoginOwners.set(parsed.loginId, context.clientId);
      try {
        return await core.runtimes.loginProvider(parsed);
      } finally {
        core.providerLoginOwners.delete(parsed.loginId);
      }
    },
  );

  core.handle(
    RESPOND_PROVIDER_AUTH_CHANNEL,
    (context, request: unknown): Promise<{ accepted: boolean }> => {
      const parsed = ProviderAuthResponseRequestSchema.parse(request);
      requireLoginOwner(parsed.loginId, context.clientId);
      return core.runtimes.respondToProviderAuth(
        parsed.loginId,
        parsed.promptId,
        parsed.value,
      );
    },
  );

  core.handle(
    CANCEL_PROVIDER_AUTH_CHANNEL,
    (context, request: unknown): Promise<{ cancelled: boolean }> => {
      const { loginId } = ProviderAuthLoginIdSchema.parse(request);
      requireLoginOwner(loginId, context.clientId);
      return core.runtimes.cancelProviderAuth(loginId);
    },
  );

  core.handle(
    LOGOUT_PROVIDER_CHANNEL,
    (_context, request: unknown): Promise<{ disposed: boolean }> =>
      core.runtimes.logoutProvider(ProviderIdSchema.parse(request).providerId),
  );

  core.handle(
    SELECT_MODEL_CHANNEL,
    (context, request: unknown): Promise<{ disposed: boolean }> =>
      core.runtimes.selectModel(
        context.clientId,
        SelectModelRequestSchema.parse(request),
      ),
  );

  core.handle(
    SELECT_DEFAULT_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectDefaultModel(
        SelectDefaultModelRequestSchema.parse(request),
      ),
  );

  core.handle(
    SELECT_UTILITY_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectUtilityModel(
        SelectUtilityModelRequestSchema.parse(request),
      ),
  );

  core.handle(
    SELECT_APPROVAL_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectApprovalModel(
        SelectApprovalModelRequestSchema.parse(request),
      ),
  );

  core.handle(
    SELECT_PROMPT_REWRITE_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectPromptRewriteModel(
        SelectPromptRewriteModelRequestSchema.parse(request),
      ),
  );

  core.handle(
    SELECT_LIVE_TRANSLATION_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectLiveTranslationModel(
        SelectLiveTranslationModelRequestSchema.parse(request),
      ),
  );

  core.handle(GET_MODEL_PICKS_CHANNEL, (): Promise<PineModelPicks> =>
    readModelPicks(core.agentDirectory),
  );

  core.handle(
    RESTORE_MODEL_PICKS_CHANNEL,
    async (_context, request: unknown): Promise<{ updated: boolean }> => {
      await restoreModelPicks(
        core.agentDirectory,
        RestoreModelPicksRequestSchema.parse(request),
      );
      return { updated: true };
    },
  );

  const recentPrompts = new RecentPromptBatch(async () =>
    readRecentPrompts(
      (await core.repository.list()).map(
        ({ id }) => core.repository.dataPaths(id).sessionsRoot,
      ),
    ),
  );
  /** Suggestions still reading the user's prompts, before the agent has them. */
  const preparingSuggestions = new Set<string>();

  core.handle(
    SUGGEST_REPLY_CHANNEL,
    async (context, request: unknown): Promise<SuggestReplyResult> => {
      const parsed = SuggestReplyRequestSchema.parse(request);
      if (!parsed.matchStyle)
        return core.runtimes.suggestReply(parsed, context.clientId);
      const { requestId } = parsed;
      if (requestId) preparingSuggestions.add(requestId);
      const samples = await recentPrompts.get();
      // Cancelled in the meantime.
      if (requestId && !preparingSuggestions.delete(requestId))
        return { suggestions: [] };
      return core.runtimes.suggestReply(parsed, context.clientId, samples);
    },
  );

  core.handle(
    CANCEL_REPLY_SUGGESTION_CHANNEL,
    async (_context, request: unknown): Promise<{ cancelled: boolean }> => {
      const parsed = CancelReplySuggestionRequestSchema.parse(request);
      if (preparingSuggestions.delete(parsed.requestId))
        return { cancelled: true };
      return core.runtimes.cancelReplySuggestion(parsed);
    },
  );

  core.handle(
    REWRITE_PROMPT_CHANNEL,
    (_context, request: unknown): Promise<RewritePromptResult> =>
      core.runtimes.rewritePrompt(RewritePromptRequestSchema.parse(request)),
  );

  core.handle(
    SELECT_IMAGE_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectImageModel(
        SelectImageModelRequestSchema.parse(request),
      ),
  );
  core.handle(
    SELECT_VIDEO_MODEL_CHANNEL,
    (_context, request: unknown): Promise<{ updated: boolean }> =>
      core.runtimes.selectVideoModel(
        SelectVideoModelRequestSchema.parse(request),
      ),
  );
}
