declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const component: DefineComponent;
  export default component;
}

interface ImportMetaEnv {
  /** Address of the cloud page. The computer list links to it when set. */
  readonly VITE_PINE_CLOUD_URL?: string;
}
