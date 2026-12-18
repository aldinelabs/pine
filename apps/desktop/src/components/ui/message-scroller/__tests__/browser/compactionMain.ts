/** Entry of the compaction scroll page (scripts/verify-compaction-scroll.mjs). */
import { createApp } from "vue";
import { createPinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import "./styles.css";
import { installPineStub } from "./steeringStub";
import CompactionScrollScenario from "./CompactionScrollScenario.vue";

installPineStub();
createApp(CompactionScrollScenario)
  .use(createPinia())
  .use(createAppI18n("en-US"))
  .use(
    createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:rest(.*)*", component: { render: () => null } }],
    }),
  )
  .mount("#app");
