import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { translations } from "../utils/translations.js";

const savedLanguage = (() => {
  try {
    const saved = localStorage.getItem("unisphere_lang");
    return ["en", "hi", "es"].includes(saved) ? saved : "en";
  } catch {
    return "en";
  }
})();

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: translations.en || {} },
      hi: { translation: translations.hi || {} },
      es: { translation: translations.es || {} }
    },
    lng: savedLanguage,
    fallbackLng: "en",
    interpolation: {
      escapeValue: false, // React already protects against XSS
      prefix: "{",
      suffix: "}"
    },
    react: {
      useSuspense: false
    }
  });

export default i18n;
