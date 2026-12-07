import { enDictionary, type TranslationDictionary } from "./en";

export type SupportedLocale = "en"; // Ready to extend: "en" | "hi" | "gu"

const dictionaries: Record<SupportedLocale, TranslationDictionary> = {
  en: enDictionary,
};

export function getDictionary(locale: SupportedLocale = "en"): TranslationDictionary {
  return dictionaries[locale] ?? enDictionary;
}
