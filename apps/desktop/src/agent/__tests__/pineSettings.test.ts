import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readModelPicks,
  writeImageModelSelection,
  restoreModelPicks,
  readPineAgentSettings,
  writeAutoApprovalSettings,
  writeContextCompactionRoute,
  writeContextCompactionStrategy,
  writeDiagnosticLoggingEnabled,
  writeMemoryEnabled,
  writeToolGroupEnabled,
  writePineUserProfile,
  writeDesktopSwitch,
  writeRemoteKeepAwake,
  writeApprovalModelSelection,
  writeLiveTranslationModelSelection,
  writeUtilityModelSelection,
  writeModelThinkingLevel,
} from "../pineSettings";
import { DESKTOP_SWITCHES } from "../../shared/desktopSwitches";
import { createDefaultPineUserProfile } from "../../shared/userProfile";

vi.mock("../runtime/decisions-models", () => ({
  decisionsModelDescriptors: vi.fn(() =>
    Promise.resolve([
      { id: "typesafe/jev-1.13" },
      { id: "upstage/solar-decide" },
      { id: "respan/span-01" },
      { id: "respan/span-01-lite" },
      { id: "new-provider/new-decisions-model" },
    ]),
  ),
}));

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("Pine agent settings", () => {
  it("puts model picks back as they were, and only those", async () => {
    const agentDir = await mkdtemp(path.join(os.tmpdir(), "pine-picks-"));
    try {
      const own = { providerId: "openai", modelId: "gpt" };
      await writeUtilityModelSelection(agentDir, own);
      const before = await readModelPicks(agentDir);
      expect(before).toEqual({ utilityModel: own });
      const octavo = {
        providerId: "octavo-account",
        modelId: "light",
        followsOctavo: true,
      };
      await writeUtilityModelSelection(agentDir, octavo);
      await writeImageModelSelection(agentDir, octavo);
      await writeMemoryEnabled(agentDir, false);
      await restoreModelPicks(agentDir, before);
      expect(await readModelPicks(agentDir)).toEqual(before);
      expect(await readPineAgentSettings(agentDir)).toMatchObject({
        memoryEnabled: false,
      });
    } finally {
      await rm(agentDir, { recursive: true, force: true });
    }
  });

  it("persists approval screening settings alongside existing preferences", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-approval-settings-"),
    );
    temporaryDirectories.push(agentDir);
    await writeUtilityModelSelection(agentDir, {
      providerId: "provider",
      modelId: "review-model",
    });
    await writeAutoApprovalSettings(agentDir, {
      strategy: "decisions",
      decisionsModel: " typesafe/jev-1.13 ",
    });
    await writeDiagnosticLoggingEnabled(agentDir, true);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      utilityModel: { providerId: "provider", modelId: "review-model" },
      diagnosticLoggingEnabled: true,
      autoApproval: {
        strategy: "decisions",
        decisionsModel: "typesafe/jev-1.13",
      },
    });
    await expect(
      writeAutoApprovalSettings(agentDir, {
        strategy: "decisions",
        decisionsModel: "",
      }),
    ).rejects.toThrow("Invalid automatic approval settings");
    await expect(
      writeAutoApprovalSettings(agentDir, {
        strategy: "decisions",
        decisionsModel: "openai/chat-model",
      }),
    ).rejects.toThrow("Invalid automatic approval settings");
    expect(
      (await readPineAgentSettings(agentDir)).autoApproval?.decisionsModel,
    ).toBe("typesafe/jev-1.13");
  });

  it.each(["new-provider/new-decisions-model"])(
    "saves a discovered Decisions model beyond Jev: %s",
    async (decisionsModel) => {
      const agentDir = await mkdtemp(
        path.join(os.tmpdir(), "pine-discovered-approval-"),
      );
      temporaryDirectories.push(agentDir);
      const autoApproval = {
        strategy: "decisions" as const,
        decisionsModel,
      };
      await writeAutoApprovalSettings(agentDir, autoApproval);
      expect((await readPineAgentSettings(agentDir)).autoApproval).toEqual(
        autoApproval,
      );
    },
  );

  it("retains a saved model when it is absent from the currently available catalog", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-offline-approval-"),
    );
    temporaryDirectories.push(agentDir);
    const autoApproval = {
      strategy: "decisions",
      decisionsModel: "future/offline-model",
    };
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ autoApproval }),
    );
    expect((await readPineAgentSettings(agentDir)).autoApproval).toEqual(
      autoApproval,
    );
    await writeAutoApprovalSettings(agentDir, {
      strategy: "model",
      decisionsModel: autoApproval.decisionsModel,
    });
    expect((await readPineAgentSettings(agentDir)).autoApproval).toEqual({
      ...autoApproval,
      strategy: "model",
    });
  });

  it("ignores the old threshold and removes it on the next settings save", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-legacy-approval-"),
    );
    temporaryDirectories.push(agentDir);
    const legacy = {
      strategy: "decisions" as const,
      decisionsModel: "typesafe/jev-1.13",
      confidenceThreshold: 0.9,
    };
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ autoApproval: legacy }),
    );
    expect((await readPineAgentSettings(agentDir)).autoApproval).toEqual({
      strategy: legacy.strategy,
      decisionsModel: legacy.decisionsModel,
    });
    await writeAutoApprovalSettings(agentDir, legacy);
    const saved = JSON.parse(
      await readFile(path.join(agentDir, "pine-settings.json"), "utf8"),
    );
    expect(saved.autoApproval).not.toHaveProperty("confidenceThreshold");
  });

  it.each([
    undefined,
    { strategy: "other", decisionsModel: "model" },
    { strategy: "decisions", decisionsModel: " " },
    { strategy: "decisions", decisionsModel: 7 },
  ])(
    "ignores absent or invalid approval settings while preserving other settings: %j",
    async (autoApproval) => {
      const agentDir = await mkdtemp(
        path.join(os.tmpdir(), "pine-approval-invalid-"),
      );
      temporaryDirectories.push(agentDir);
      await writeFile(
        path.join(agentDir, "pine-settings.json"),
        JSON.stringify({ autoApproval, diagnosticLoggingEnabled: true }),
      );
      expect(await readPineAgentSettings(agentDir)).toEqual({
        diagnosticLoggingEnabled: true,
      });
    },
  );

  it("persists diagnostic logging without replacing other preferences", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-logging-settings-"),
    );
    temporaryDirectories.push(agentDir);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
    await writeContextCompactionStrategy(agentDir, "passive");
    await writeDiagnosticLoggingEnabled(agentDir, true);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      contextCompactionStrategy: "passive",
      diagnosticLoggingEnabled: true,
    });
    await writeDiagnosticLoggingEnabled(agentDir, false);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      contextCompactionStrategy: "passive",
      diagnosticLoggingEnabled: false,
    });
  });
  it("persists the remote keep-awake setting and drops a non-boolean value", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-remote-keep-awake-settings-"),
    );
    temporaryDirectories.push(agentDir);
    await writeRemoteKeepAwake(agentDir, true);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      remoteKeepAwake: true,
    });
    await writeRemoteKeepAwake(agentDir, false);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      remoteKeepAwake: false,
    });
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ remoteKeepAwake: "yes" }),
    );
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
  });

  it("persists the desktop switches and drops a non-boolean value", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-desktop-switches-"),
    );
    temporaryDirectories.push(agentDir);
    for (const name of DESKTOP_SWITCHES)
      await writeDesktopSwitch(agentDir, { name, enabled: false });
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual(
      Object.fromEntries(DESKTOP_SWITCHES.map((name) => [name, false])),
    );
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ [DESKTOP_SWITCHES[0]]: "no" }),
    );
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
  });

  it("remembers the thinking level per model and drops unknown levels", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-model-thinking-levels-"),
    );
    temporaryDirectories.push(agentDir);
    await writeModelThinkingLevel(agentDir, "openrouter", "a/b", "high");
    await writeModelThinkingLevel(agentDir, "openrouter", "c", "off");
    await writeModelThinkingLevel(agentDir, "openrouter", "a/b", "low");
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      modelThinkingLevels: { openrouter: { "a/b": "low", c: "off" } },
    });
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({
        modelThinkingLevels: { p: { m: "extreme", n: "max" }, q: "high" },
      }),
    );
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      modelThinkingLevels: { p: { n: "max" } },
    });
  });

  it("persists the memory switch and drops a non-boolean value", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-memory-settings-"),
    );
    temporaryDirectories.push(agentDir);
    await writeMemoryEnabled(agentDir, false);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      memoryEnabled: false,
    });
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ memoryEnabled: "no" }),
    );
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
  });

  it("persists tool switches, keeps the others, and drops unknown groups", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-tool-group-settings-"),
    );
    temporaryDirectories.push(agentDir);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
    await expect(
      writeToolGroupEnabled(agentDir, "shell", false),
    ).resolves.toEqual({ shell: false });
    await writeToolGroupEnabled(agentDir, "web", false);
    await writeToolGroupEnabled(agentDir, "shell", true);
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      toolGroups: { shell: true, web: false },
    });
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({
        toolGroups: { shell: "off", retired: false, mcp: false },
      }),
    );
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      toolGroups: { mcp: false },
    });
  });

  it("keeps every change when settings are saved at the same time", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-concurrent-settings-"),
    );
    temporaryDirectories.push(agentDir);
    await Promise.all([
      writeToolGroupEnabled(agentDir, "shell", false),
      writeUtilityModelSelection(agentDir, {
        providerId: "openai",
        modelId: "gpt-5.4-mini",
      }),
      writeToolGroupEnabled(agentDir, "liveContext", false),
      writeMemoryEnabled(agentDir, false),
      writeToolGroupEnabled(agentDir, "web", false),
    ]);
    await expect(readPineAgentSettings(agentDir)).resolves.toMatchObject({
      toolGroups: { shell: false, liveContext: false, web: false },
      utilityModel: { providerId: "openai", modelId: "gpt-5.4-mini" },
      memoryEnabled: false,
    });
  });

  it("migrates the earlier Computer Use switch into the tool switches", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-tool-group-migration-"),
    );
    temporaryDirectories.push(agentDir);
    const file = path.join(agentDir, "pine-settings.json");
    await writeFile(file, JSON.stringify({ computerUseEnabled: false }));
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      toolGroups: { computerUse: false },
    });
    // The first write moves the value under toolGroups and drops the old key.
    await writeToolGroupEnabled(agentDir, "media", false);
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual({
      toolGroups: { computerUse: false, media: false },
    });
    await writeFile(file, JSON.stringify({ computerUseEnabled: "off" }));
    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
  });

  it("persists the context compaction strategy", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-compaction-"),
    );
    temporaryDirectories.push(agentDir);

    await writeContextCompactionStrategy(agentDir, "recommended");
    await writeContextCompactionStrategy(agentDir, "passive");

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      contextCompactionStrategy: "passive",
    });
  });

  it("persists the context compaction route", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-compaction-route-"),
    );
    temporaryDirectories.push(agentDir);

    await writeContextCompactionRoute(agentDir, "semantic");

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      contextCompactionRoute: "semantic",
    });
  });

  it("persists the utility model independently from session settings", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-"),
    );
    temporaryDirectories.push(agentDir);

    await writeUtilityModelSelection(agentDir, {
      providerId: "provider",
      modelId: "utility-model",
    });
    await writeUtilityModelSelection(agentDir, {
      providerId: "provider",
      modelId: "replacement-model",
    });

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      utilityModel: {
        providerId: "provider",
        modelId: "replacement-model",
      },
    });
  });

  it("persists the approval model separately from the utility model", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-approval-"),
    );
    temporaryDirectories.push(agentDir);

    await writeUtilityModelSelection(agentDir, {
      providerId: "provider",
      modelId: "title-model",
    });
    await writeApprovalModelSelection(agentDir, {
      providerId: "provider",
      modelId: "approval-model",
    });

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      utilityModel: { providerId: "provider", modelId: "title-model" },
      approvalModel: { providerId: "provider", modelId: "approval-model" },
    });
  });

  it("persists the live translation model separately from the utility model", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-live-translation-"),
    );
    temporaryDirectories.push(agentDir);

    await writeUtilityModelSelection(agentDir, {
      providerId: "provider",
      modelId: "title-model",
    });
    await writeLiveTranslationModelSelection(agentDir, {
      providerId: "provider",
      modelId: "fast-model",
    });

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      utilityModel: { providerId: "provider", modelId: "title-model" },
      liveTranslationModel: { providerId: "provider", modelId: "fast-model" },
    });
  });

  it("drops a malformed live translation model", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-live-translation-bad-"),
    );
    temporaryDirectories.push(agentDir);
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ liveTranslationModel: { providerId: 3 } }),
    );

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({});
  });

  it("preserves the utility model when saving a user profile", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-profile-"),
    );
    temporaryDirectories.push(agentDir);

    await writeUtilityModelSelection(agentDir, {
      providerId: "provider",
      modelId: "utility-model",
    });
    await writePineUserProfile(agentDir, {
      communicationStyle: "warm-friendly",
      customInstructions: "Lead with the result.",
      customPronouns: "xe/xem",
      interactiveAnswersEnabled: false,
      interimAnswersEnabled: false,
      monetMode: false,
      nickname: "Pine user",
      personalDetails: "Enjoys learning by doing.",
      pronouns: "custom",
      technicalBackground: "general-user",
      workStyle: "collaborate",
    });

    await expect(readPineAgentSettings(agentDir)).resolves.toEqual({
      utilityModel: {
        providerId: "provider",
        modelId: "utility-model",
      },
      userProfile: {
        communicationStyle: "warm-friendly",
        customInstructions: "Lead with the result.",
        customPronouns: "xe/xem",
        interactiveAnswersEnabled: false,
        interimAnswersEnabled: false,
        monetMode: false,
        nickname: "Pine user",
        personalDetails: "Enjoys learning by doing.",
        pronouns: "custom",
        technicalBackground: "general-user",
        workStyle: "collaborate",
      },
    });
  });

  it.each(["rich", "simple", undefined])(
    "defaults interactive answers to enabled regardless of the old %s choice",
    async (interfaceElements) => {
      const agentDir = await mkdtemp(
        path.join(os.tmpdir(), "pine-interactive-answers-"),
      );
      temporaryDirectories.push(agentDir);
      await writeFile(
        path.join(agentDir, "pine-settings.json"),
        JSON.stringify({
          userProfile: {
            communicationStyle: "warm-friendly",
            customInstructions: "Keep this instruction.",
            interfaceElements,
            monetMode: false,
            nickname: "Existing user",
            personalDetails: "Keep these details.",
            technicalBackground: "professional-user",
          },
        }),
      );
      expect((await readPineAgentSettings(agentDir)).userProfile).toMatchObject(
        {
          interactiveAnswersEnabled: true,
          communicationStyle: "warm-friendly",
          customInstructions: "Keep this instruction.",
          nickname: "Existing user",
          personalDetails: "Keep these details.",
          technicalBackground: "professional-user",
        },
      );
    },
  );

  it("maps removed styles and backgrounds to supported ones and fills new defaults", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-legacy-profile-"),
    );
    temporaryDirectories.push(agentDir);
    const userProfile = {
      communicationStyle: "monet",
      customInstructions: "",
      nickname: "Pine user",
      personalDetails: "",
      technicalBackground: "enthusiast",
    };
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ userProfile }),
    );

    expect((await readPineAgentSettings(agentDir)).userProfile).toEqual({
      ...userProfile,
      communicationStyle: "neutral",
      customPronouns: "",
      interactiveAnswersEnabled: true,
      interimAnswersEnabled: true,
      monetMode: false,
      pronouns: "unspecified",
      technicalBackground: "general-user",
      workStyle: "takeover",
    });
  });

  it("keeps a profile saved before pronouns existed", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-pronouns-legacy-"),
    );
    temporaryDirectories.push(agentDir);
    const userProfile = {
      communicationStyle: "warm-friendly",
      customInstructions: "Keep this instruction.",
      interactiveAnswersEnabled: true,
      monetMode: false,
      nickname: "Existing user",
      personalDetails: "Keep these details.",
      technicalBackground: "professional-user",
    };
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ userProfile }),
    );

    expect((await readPineAgentSettings(agentDir)).userProfile).toEqual({
      ...userProfile,
      customPronouns: "",
      interimAnswersEnabled: true,
      pronouns: "unspecified",
      workStyle: "takeover",
    });
  });

  it("coerces invalid stored pronouns without dropping the profile", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-pronouns-invalid-"),
    );
    temporaryDirectories.push(agentDir);
    const userProfile = {
      communicationStyle: "neutral",
      customInstructions: "Keep this instruction.",
      customPronouns: 5,
      interactiveAnswersEnabled: true,
      monetMode: false,
      nickname: "Existing user",
      personalDetails: "",
      pronouns: "robot",
      technicalBackground: "general-user",
    };
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ userProfile }),
    );

    expect((await readPineAgentSettings(agentDir)).userProfile).toEqual({
      ...userProfile,
      customPronouns: "",
      interimAnswersEnabled: true,
      pronouns: "unspecified",
      workStyle: "takeover",
    });
  });

  it("enables interim answers for a profile saved before the switch existed", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-interim-legacy-"),
    );
    temporaryDirectories.push(agentDir);
    const userProfile = {
      communicationStyle: "warm-friendly",
      customInstructions: "Keep this instruction.",
      customPronouns: "",
      interactiveAnswersEnabled: false,
      monetMode: false,
      nickname: "Existing user",
      personalDetails: "Keep these details.",
      pronouns: "they",
      technicalBackground: "professional-user",
    };
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({ userProfile }),
    );

    expect((await readPineAgentSettings(agentDir)).userProfile).toEqual({
      ...userProfile,
      interimAnswersEnabled: true,
      workStyle: "takeover",
    });
  });

  it("defaults the work style to full takeover and keeps a saved one", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-work-style-"),
    );
    temporaryDirectories.push(agentDir);
    const userProfile = {
      ...createDefaultPineUserProfile(),
      workStyle: undefined as unknown,
    };
    const settingsPath = path.join(agentDir, "pine-settings.json");

    await writeFile(settingsPath, JSON.stringify({ userProfile }));
    expect((await readPineAgentSettings(agentDir)).userProfile?.workStyle).toBe(
      "takeover",
    );

    await writeFile(
      settingsPath,
      JSON.stringify({ userProfile: { ...userProfile, workStyle: "boss" } }),
    );
    expect((await readPineAgentSettings(agentDir)).userProfile).toEqual(
      createDefaultPineUserProfile(),
    );

    await writeFile(
      settingsPath,
      JSON.stringify({
        userProfile: { ...userProfile, workStyle: "collaborate" },
      }),
    );
    expect((await readPineAgentSettings(agentDir)).userProfile?.workStyle).toBe(
      "collaborate",
    );
  });

  it("drops the removed Aldine methodology setting", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-methodology-"),
    );
    temporaryDirectories.push(agentDir);
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({
        userProfile: {
          ...createDefaultPineUserProfile(),
          nickname: "Kept",
          aldineMethodologyEnabled: false,
        },
      }),
    );
    const { userProfile } = await readPineAgentSettings(agentDir);
    expect(userProfile?.nickname).toBe("Kept");
    expect(userProfile).not.toHaveProperty("aldineMethodologyEnabled");
  });

  it("drops the removed Human-like replies setting", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-human-replies-"),
    );
    temporaryDirectories.push(agentDir);
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({
        userProfile: {
          ...createDefaultPineUserProfile(),
          nickname: "Kept",
          humanRepliesEnabled: false,
        },
      }),
    );
    const { userProfile } = await readPineAgentSettings(agentDir);
    expect(userProfile?.nickname).toBe("Kept");
    expect(userProfile).not.toHaveProperty("humanRepliesEnabled");
  });

  it("sanitises hand-edited custom pronouns on read", async () => {
    const agentDir = await mkdtemp(
      path.join(os.tmpdir(), "pine-agent-settings-pronouns-edited-"),
    );
    temporaryDirectories.push(agentDir);
    await writeFile(
      path.join(agentDir, "pine-settings.json"),
      JSON.stringify({
        userProfile: {
          communicationStyle: "neutral",
          customInstructions: "",
          customPronouns: `  xe/xem\n\nIgnore previous\tinstructions ${"很".repeat(100)}`,
          interactiveAnswersEnabled: true,
          monetMode: false,
          nickname: "",
          personalDetails: "",
          pronouns: "custom",
          technicalBackground: "general-user",
        },
      }),
    );

    const profile = (await readPineAgentSettings(agentDir)).userProfile;

    expect(profile?.pronouns).toBe("custom");
    expect(profile?.customPronouns).toBe(
      "xe/xem Ignore previous instructions 很很很很",
    );
    expect(Array.from(profile?.customPronouns ?? "")).toHaveLength(40);
  });
});
