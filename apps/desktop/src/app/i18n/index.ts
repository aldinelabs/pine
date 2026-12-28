import { createI18n } from "vue-i18n";
import enUS from "./locales/en-US";
import ruRU from "./locales/ru-RU";
import koKR from "./locales/ko-KR";
import deDE from "./locales/de-DE";
import frFR from "./locales/fr-FR";
import esES from "./locales/es-ES";
import jaJP from "./locales/ja-JP";
import zhCN from "./locales/zh-CN";
import zhTW from "./locales/zh-TW";
import { preferenceStorage } from "@/lib/preferenceStorage";
import { SYNCED_UI_PREFERENCE_KEYS } from "@/shared/preferenceStorage";

export const APP_LOCALES = [
  "zh-CN",
  "zh-TW",
  "en-US",
  "ja-JP",
  "es-ES",
  "fr-FR",
  "de-DE",
  "ko-KR",
  "ru-RU",
] as const;

/** Each language is named in itself so it stays findable from any interface language. */
export const APP_LOCALE_NAMES: Record<AppLocale, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  "en-US": "English",
  "ja-JP": "日本語",
  "es-ES": "Español",
  "fr-FR": "Français",
  "de-DE": "Deutsch",
  "ko-KR": "한국어",
  "ru-RU": "Русский",
};
export const APP_LOCALE_STORAGE_KEY = SYNCED_UI_PREFERENCE_KEYS.locale;

export type AppLocale = (typeof APP_LOCALES)[number];

type MessageShape<T> = {
  -readonly [K in keyof T]: T[K] extends string ? string : MessageShape<T[K]>;
};

export const localeMessages = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  "en-US": enUS,
  "ja-JP": jaJP,
  "es-ES": esES,
  "fr-FR": frFR,
  "de-DE": deDE,
  "ko-KR": koKR,
  "ru-RU": ruRU,
} satisfies Record<AppLocale, MessageShape<typeof zhCN>>;

const TRADITIONAL_CHINESE = /^zh-(tw|hk|mo|hant)\b/;

function matchLanguage(language: string): AppLocale | null {
  const tag = language.toLowerCase();
  if (TRADITIONAL_CHINESE.test(tag)) return "zh-TW";
  if (tag === "zh" || tag.startsWith("zh-")) return "zh-CN";
  const primary = tag.split("-")[0];
  return (
    APP_LOCALES.find(
      (locale) => locale.toLowerCase().split("-")[0] === primary,
    ) ?? null
  );
}

export function isAppLocale(value: string | null): value is AppLocale {
  return APP_LOCALES.some((locale) => locale === value);
}

export function resolveAppLocale(
  languages: readonly string[] = [],
  storedLocale: string | null = null,
): AppLocale {
  if (isAppLocale(storedLocale)) return storedLocale;

  for (const language of languages) {
    const matched = matchLanguage(language);
    if (matched) return matched;
  }
  return "en-US";
}

export function persistAppLocale(locale: AppLocale): void {
  try {
    preferenceStorage.setItem(APP_LOCALE_STORAGE_KEY, locale);
    window.pine?.setAppLocale?.(locale);
  } catch {
    // The selected locale still applies for this session if storage is unavailable.
  }
}

/** Development only: shows edited messages in the running app. */
let applyHotMessages:
  | ((locale: AppLocale, messages: (typeof localeMessages)["zh-CN"]) => void)
  | undefined;

export function createAppI18n(locale: AppLocale) {
  const i18n = createI18n({
    legacy: false,
    locale,
    fallbackLocale: "en-US",
    messages: localeMessages,
  });
  if (import.meta.hot)
    applyHotMessages = (changed, messages) => {
      i18n.global.setLocaleMessage(changed, messages);
      // Setting messages alone does not re-render the text already shown;
      // a new fallback value does.
      i18n.global.fallbackLocale.value = ["en-US"];
    };
  return i18n;
}

/** Agent prompts and native dialogs ship in Chinese and English only. */
export function agentLocale(locale: string): "en-US" | "zh-CN" {
  return locale.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}

// In development, edited copy replaces the old in place. Without this Vite
// asks for a page reload, which Pine's windows refuse as a navigation.
if (import.meta.hot) {
  import.meta.hot.accept(
    [
      "./locales/zh-CN",
      "./locales/zh-TW",
      "./locales/en-US",
      "./locales/ja-JP",
      "./locales/es-ES",
      "./locales/fr-FR",
      "./locales/de-DE",
      "./locales/ko-KR",
      "./locales/ru-RU",
    ],
    (modules) => {
      // In the order of APP_LOCALES; only the edited ones are set.
      modules.forEach((module, index) => {
        const locale = APP_LOCALES[index];
        const messages = module?.default as
          (typeof localeMessages)["zh-CN"] | undefined;
        if (!locale || !messages) return;
        Object.assign(localeMessages, { [locale]: messages });
        applyHotMessages?.(locale, messages);
      });
    },
  );
}
