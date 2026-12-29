import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { vi } from "vitest";
import type { Component } from "vue";
import { createAppI18n } from "@/app/i18n";
import type {
  AccountSyncStatus,
  ProjectSyncStatus,
} from "@/shared/accountSync";
import type { AccountSyncApi } from "@/shared/accountSyncApi";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";

export const syncStatus = (
  change: Partial<AccountSyncStatus> = {},
): AccountSyncStatus => ({
  isAvailable: true,
  scope: { settings: true, projects: true },
  settingsEnabled: false,
  isLocked: false,
  projects: [],
  indicator: { kind: "quiet" },
  ...change,
});

export const projectSync = (
  change: Partial<ProjectSyncStatus> = {},
): ProjectSyncStatus => ({
  projectId: "p1",
  workspaceId: "w1",
  phase: "idle",
  filesDone: 0,
  filesTotal: 0,
  bytesDone: 0,
  bytesTotal: 0,
  conflicts: 0,
  ...change,
});

/** Mounts with a signed-in account and an account sync that answers `api`. */
export function mountSync(
  component: Component,
  options: {
    api?: Partial<Record<keyof AccountSyncApi, unknown>>;
    status?: AccountSyncStatus;
    props?: Record<string, unknown>;
    isSignedIn?: boolean;
  } = {},
) {
  const status = options.status ?? syncStatus();
  const pinia = createPinia();
  setActivePinia(pinia);
  const accountSync = {
    status: vi.fn().mockResolvedValue(status),
    refresh: vi.fn().mockResolvedValue(status),
    onChanged: vi.fn(() => () => undefined),
    onSettingsApplied: vi.fn(() => () => undefined),
    cloudWorkspaces: vi.fn().mockResolvedValue({ ok: true, workspaces: [] }),
    privacy: vi.fn().mockResolvedValue({
      locks: [],
      requests: [],
      isRefused: false,
    }),
    files: vi.fn().mockResolvedValue({
      skipped: [],
      choices: {},
      conflicts: [],
      elsewhere: [],
    }),
    ...options.api,
  };
  const account = {
    state: options.isSignedIn === false ? "signed-out" : "signed-in",
  };
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      accountSync,
      getAldineAccount: vi.fn().mockResolvedValue(account),
      onAldineAccountChanged: vi.fn(() => () => undefined),
    },
  });
  useAccountSyncStore().status = status;
  useAldineAccountStore().status = account as never;
  const wrapper = mount(component, {
    attachTo: document.body,
    props: options.props,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  return { accountSync, store: useAccountSyncStore(), wrapper };
}

export const inBody = (testId: string) =>
  document.body.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
