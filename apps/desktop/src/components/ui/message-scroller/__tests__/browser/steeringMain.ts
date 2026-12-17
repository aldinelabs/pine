/** Entry of the staged steering page (scripts/verify-steering-flip.mjs). */
import { createApp } from "vue";
import { createPinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import "./styles.css";
import { installPineStub } from "./steeringStub";
import StagedSteeringScenario from "./StagedSteeringScenario.vue";

installPineStub();
createApp(StagedSteeringScenario)
  .use(createPinia())
  .use(createAppI18n("en-US"))
  .use(
    createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:rest(.*)*", component: { render: () => null } }],
    }),
  )
  .mount("#app");
