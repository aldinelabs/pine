import { useI18n } from "vue-i18n";
import { parseCommandCodeMessage } from "@/shared/commandCode";

/** Pine's own words about Command Code in the app's language; others as written. */
export function useCommandCodeText(): (message: string) => string {
  const { t } = useI18n();
  return (message) => {
    const parsed = parseCommandCodeMessage(message);
    if (!parsed) return message;
    const text = t(`providers.commandCode.${parsed.text}`);
    return parsed.detail ? `${text} ${parsed.detail}` : text;
  };
}
