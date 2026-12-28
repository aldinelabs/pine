declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const component: DefineComponent;
  export default component;
}

interface ImportMetaEnv {
  /** Aldine Account's address, when it is not the real one. */
  readonly VITE_ALDINE_ACCOUNT_URL?: string;
  /** Address of the cloud page. The computer list links to it when set. */
  readonly VITE_PINE_CLOUD_URL?: string;
  /** Address of the Remote Control page, for the cloud page's way back. */
  readonly VITE_PINE_RC_URL?: string;
}
