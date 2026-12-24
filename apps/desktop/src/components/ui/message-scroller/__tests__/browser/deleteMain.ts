/** Entry of the deleted turn page (scripts/verify-delete-turn.mjs). */
import { createApp } from "vue";
import { createPinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import "./styles.css";
import { installPineStub, SESSION } from "./steeringStub";
import DeleteTurnScenario from "./DeleteTurnScenario.vue";

const query = new URLSearchParams(location.search);
document.documentElement.classList.toggle("dark", query.has("dark"));

installPineStub({
  openProject: () =>
    Promise.resolve({ project: { id: "p1", name: "Demo", folders: [] } }),
  deleteSessionTurn: () => Promise.resolve({ session: SESSION }),
});
createApp(DeleteTurnScenario)
  .use(createPinia())
  .use(
    createAppI18n(
      (query.get("locale") ?? "en-US") as Parameters<typeof createAppI18n>[0],
    ),
  )
  .use(
    createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:rest(.*)*", component: { render: () => null } }],
    }),
  )
  .mount("#app");
