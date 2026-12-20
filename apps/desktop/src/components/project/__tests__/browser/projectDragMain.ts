/** Entry of the sidebar's project list (scripts/verify-project-drag.mjs). */
import { createPinia } from "pinia";
import { createApp, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import AllProjectsSessionList from "@/components/project/AllProjectsSessionList.vue";
import { SidebarProvider } from "@/components/ui/sidebar";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "@/shared/projects";
import type { ProjectSessionSearchResult } from "@/shared/sessions";
import { useProjectStore } from "@/stores/project";
import { useSessionHistoryStore } from "@/stores/sessionHistory";
import "./styles.css";

const CREATED_AT = "2000-01-01T00:00:00.000Z";
const NAMES = "Amber Birch Cedar Dune Ember Fjord Grove Harbor Iris Juniper";
/** Sessions per project, so the groups differ in height. */
const SESSIONS = [3, 5, 0, 2, 6, 1, 4, 2, 7, 3];

const project = (id: string, name: string): PineProject => ({
  createdAt: CREATED_AT,
  defaultFolderId: "folder",
  folders: [],
  id,
  name,
  schemaVersion: 1,
  updatedAt: CREATED_AT,
});
const session = (
  projectId: string,
  index: number,
): ProjectSessionSearchResult => ({
  createdAt: CREATED_AT,
  id: `${projectId}-session-${index}`,
  messageCount: 1,
  name: `${projectId} conversation ${index + 1}`,
  projectId,
  updatedAt: CREATED_AT,
});

const projects = NAMES.split(" ").map((name) =>
  project(name.toLowerCase(), name),
);
const sessions = [
  session(TEMPORARY_WORKSPACE_PROJECT_ID, 0),
  ...projects.flatMap(({ id }, index) =>
    Array.from({ length: SESSIONS[index] }, (_, at) => session(id, at)),
  ),
];
Object.defineProperty(window, "pine", {
  value: new Proxy(
    { listAllRecentSessions: () => Promise.resolve({ sessions }) },
    {
      get: (target, name) => {
        if (typeof name !== "string" || name === "then") return undefined;
        if (name in target) return Reflect.get(target, name);
        if (/^on[A-Z]/.test(name)) return () => () => undefined;
        return () => new Promise(() => undefined);
      },
    },
  ),
});

if (new URLSearchParams(location.search).has("dark"))
  document.documentElement.classList.add("dark");

const pinia = createPinia();
const app = createApp({
  render: () =>
    h(SidebarProvider, () =>
      h(
        "div",
        { class: "flex h-screen w-72 flex-col bg-sidebar" },
        h(AllProjectsSessionList),
      ),
    ),
})
  .use(pinia)
  .use(createAppI18n("en-US"))
  .use(
    createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:rest(.*)*", component: { render: () => null } }],
    }),
  );
const projectStore = useProjectStore(pinia);
projectStore.projects = [
  project(TEMPORARY_WORKSPACE_PROJECT_ID, "Temporary"),
  ...projects,
];
app.mount("#app");

interface Sample {
  at: number;
  scroll: number;
  /** Each project's top in the window, and its offset from the layout. */
  items: { id: string; top: number; height: number }[];
}
const items = () => [
  ...document.querySelectorAll<HTMLElement>("[data-project-item]"),
];
let samples: Sample[] | undefined;
function sample(): void {
  if (!samples) return;
  samples.push({
    at: performance.now(),
    scroll: document.querySelector("[data-slot=scroll-area-viewport]")!
      .scrollTop,
    items: items().map((item) => {
      const { top, height } = item.getBoundingClientRect();
      return { id: item.dataset.projectItem!, top, height };
    }),
  });
  requestAnimationFrame(sample);
}

const api = {
  order: () => items().map((item) => item.dataset.projectItem!),
  override: () => useSessionHistoryStore(pinia).projectOrder,
  /** Inline styles left on the list, which a settled drag clears. */
  leftovers: () =>
    items().flatMap((item) =>
      [
        item,
        ...item.querySelectorAll<HTMLElement>(
          ":scope > [data-slot=collapsible-content]",
        ),
      ].flatMap(({ style }) =>
        [style.transform, style.clipPath, style.zIndex, style.opacity].filter(
          Boolean,
        ),
      ),
    ),
  record() {
    samples = [];
    requestAnimationFrame(sample);
  },
  stop() {
    const recorded = samples ?? [];
    samples = undefined;
    return recorded;
  },
  addSession(projectId: string) {
    sessions.unshift({
      ...session(projectId, 90 + sessions.length),
      name: "Started meanwhile",
    });
    projectStore.projects = [...projectStore.projects].reverse();
    projectStore.projects = [...projectStore.projects, project("new", "New")];
  },
};
declare global {
  interface Window {
    pineProjectDragTest: typeof api;
  }
}
window.pineProjectDragTest = api;
