import type { Pinia } from "pinia";
import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw,
  type Router,
  type RouterHistory,
} from "vue-router";
import { isConversationFrame } from "@/lib/conversationFrame";
import { DEVICE_FRAME_ROUTE } from "@/shared/deviceFrame";
import { ROUTE_NAMES } from "./routes";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: ROUTE_NAMES.workspace,
    component: () => import("@/views/ProjectView.vue"),
  },
  {
    // The floating composer window loads this route; see QuickComposerView.
    path: "/quick-composer",
    name: ROUTE_NAMES.quickComposer,
    component: () => import("@/views/QuickComposerView.vue"),
  },
  {
    // One conversation, inside a window of Pine on another device.
    path: DEVICE_FRAME_ROUTE,
    name: ROUTE_NAMES.conversationFrame,
    component: () => import("@/views/ProjectView.vue"),
    beforeEnter: () => isConversationFrame() || { name: ROUTE_NAMES.workspace },
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: { name: ROUTE_NAMES.workspace },
  },
];

/**
 * Pine has a single workspace view, plus the floating composer's own. The open tabs, not the route, decide
 * which project the window shows; the route only carries UI state such as
 * the active tab, so the Pinia instance is accepted for API stability.
 */
export function createAppRouter(
  _pinia: Pinia,
  history: RouterHistory = createWebHashHistory(),
): Router {
  return createRouter({ history, routes });
}
