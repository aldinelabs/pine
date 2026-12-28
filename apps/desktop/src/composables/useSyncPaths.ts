import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { useProjectStore } from "@/stores/project";

/** Workspace paths as people read them: `<folder>/<path>` without the id. */
export function useSyncPaths(projectId: MaybeRefOrGetter<string>) {
  const projectStore = useProjectStore();
  const folders = computed(
    () =>
      projectStore.projects.find(({ id }) => id === toValue(projectId))
        ?.folders ?? [],
  );

  function displayPath(path: string): string {
    const slash = path.indexOf("/");
    const id = slash < 0 ? path : path.slice(0, slash);
    const rest = slash < 0 ? "" : path.slice(slash + 1);
    const name = folders.value.find((folder) => folder.id === id)?.name;
    if (!rest) return name ?? path;
    // One folder needs no name in front of everything.
    return folders.value.length > 1 && name ? `${name}/${rest}` : rest;
  }

  return { displayPath };
}
