import type { ComposerTranslation } from "vue-i18n";
import {
  DEVICE_LINK_PROBLEMS,
  type DeviceLinkProblem,
  type DeviceLinkText,
  type DeviceWindowTexts,
} from "@/shared/deviceLinks";

/** What a device's window says until that device's Pine shows in it. */
export function deviceWindowTexts(
  t: ComposerTranslation,
  locale: string,
  isCloud = false,
  /** What says which plan Pine Cloud needs, when the account's lacks it. */
  cloudPlan?: string,
): DeviceWindowTexts {
  const text = (key: string): DeviceLinkText => ({
    title: t(`deviceLinks.window.${key}.title`),
    description: t(`deviceLinks.window.${key}.description`),
  });
  const problems = Object.fromEntries(
    DEVICE_LINK_PROBLEMS.map((problem) => [
      problem,
      text(`problems.${problem}`),
    ]),
  ) as Record<DeviceLinkProblem, DeviceLinkText>;
  if (isCloud && cloudPlan)
    problems["not-allowed"] = {
      ...problems["not-allowed"],
      description: cloudPlan,
    };
  return {
    locale,
    retry: t("deviceLinks.retry"),
    connecting: text(isCloud ? "waking" : "connecting"),
    confirming: text("confirming"),
    problems,
  };
}
