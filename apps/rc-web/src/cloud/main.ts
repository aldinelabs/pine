import { createApp } from "vue";
import { i18n, setPageTitle } from "@/i18n";
import { followScheme } from "@/scheme";
import "@/index.css";
import CloudApp from "./CloudApp.vue";
import { start } from "./cloud";

setPageTitle("cloudTitle");
followScheme();
createApp(CloudApp).use(i18n).mount("#ui");
void start();
