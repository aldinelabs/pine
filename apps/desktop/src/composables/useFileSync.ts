import { computed, ref, toValue, watch, type MaybeRefOrGetter } from "vue";
import type { SyncChoice } from "@/shared/accountSync";
import type { ProjectSyncFiles } from "@/shared/accountSyncApi";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useSyncRequest } from "./useSyncRequest";

/** What the file list says about a file of a project that syncs. */
export type FileSyncState = "synced" | "notSynced" | "conflict";

/** How the files of a project sync, and the person's choice for each. */
export function useFileSync(
  projectId: MaybeRefOrGetter<string | undefined>,
  isActive: MaybeRefOrGetter<boolean>,
) {
  const sync = useAccountSyncStore();
  const { run } = useSyncRequest();
  void sync.connect();
  const files = ref<ProjectSyncFiles>();
  const status = computed(() => sync.projectStatus(toValue(projectId) ?? ""));
  const isOn = computed(() => status.value !== undefined);

  async function load(): Promise<void> {
    const id = toValue(projectId);
    if (!id || !isOn.value || !toValue(isActive)) {
      if (!isOn.value) files.value = undefined;
      return;
    }
    const next = await window.pine?.accountSync
      ?.files(id)
      .catch(() => undefined);
    if (next && id === toValue(projectId)) files.value = next;
  }
  watch(
    () => [
      toValue(projectId),
      toValue(isActive),
      isOn.value,
      status.value?.lastSyncedAt,
      status.value?.conflicts,
    ],
    load,
    { immediate: true },
  );

  const conflicts = computed(
    () => new Set(files.value?.conflicts.map(({ path }) => path)),
  );
  const skipped = computed(
    () => new Set(files.value?.skipped.map(({ path }) => path)),
  );

  /** The path itself, then every folder around it. */
  function* upwards(path: string): Generator<string> {
    let current = path;
    for (;;) {
      yield current;
      const slash = current.lastIndexOf("/");
      if (slash < 0) return;
      current = current.slice(0, slash);
    }
  }

  /** The nearest choice: the file's own, or that of a folder around it. */
  function choiceOf(path: string): SyncChoice | undefined {
    const choices = files.value?.choices ?? {};
    for (const each of upwards(path))
      if (Object.hasOwn(choices, each)) return choices[each];
    return undefined;
  }

  function stateOf(path: string): FileSyncState | undefined {
    if (!files.value) return undefined;
    if (conflicts.value.has(path)) return "conflict";
    // A choice counts at once, before the next round has listed it.
    const choice = choiceOf(path);
    if (choice) return choice === "never" ? "notSynced" : "synced";
    for (const each of upwards(path))
      if (skipped.value.has(each)) return "notSynced";
    return "synced";
  }

  async function choose(path: string, choice: SyncChoice): Promise<void> {
    const id = toValue(projectId);
    if (!id) return;
    if (!(await run((api) => api.choose({ projectId: id, path, choice }))))
      return;
    if (files.value)
      files.value = {
        ...files.value,
        choices: { ...files.value.choices, [path]: choice },
      };
  }

  return { choose, isOn, stateOf };
}
