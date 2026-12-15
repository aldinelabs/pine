/** Entry of the reply finish page (scripts/verify-reply-finish.mjs). */
import { createApp } from "vue";
import { createPinia } from "pinia";
import { createAppI18n } from "@/app/i18n";
import "./styles.css";
import ReplyFinishScenario from "./ReplyFinishScenario.vue";

createApp(ReplyFinishScenario)
  .use(createPinia())
  .use(createAppI18n("en-US"))
  .mount("#app");
