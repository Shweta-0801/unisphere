import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from "react";
import i18n from "../i18n/config";
import { translations, SUPPORTED_LANGUAGES } from "../utils/translations";
import { translationService } from "../services/translationService";

const LanguageContext = createContext(null);

// Build a flat English-to-target lookup dictionary from existing structured translations
function buildFlatLookup(enObj, targetObj, map = new Map()) {
  if (!enObj || !targetObj || typeof enObj !== "object" || typeof targetObj !== "object") {
    return map;
  }
  Object.keys(enObj).forEach((key) => {
    const enVal = enObj[key];
    const targetVal = targetObj[key];
    if (typeof enVal === "string" && typeof targetVal === "string" && !enVal.includes("{")) {
      const normalized = enVal.trim();
      if (normalized && !map.has(normalized)) {
        map.set(normalized, targetVal);
      }
    } else if (typeof enVal === "object" && typeof targetVal === "object") {
      buildFlatLookup(enVal, targetVal, map);
    }
  });
  return map;
}

function interpolateParams(template, params) {
  if (!params || typeof params !== "object" || typeof template !== "string") return template;
  let result = template;
  Object.keys(params).forEach((paramKey) => {
    result = result.replace(
      new RegExp(`\\{${paramKey}\\}`, "g"),
      params[paramKey] !== undefined && params[paramKey] !== null ? String(params[paramKey]) : ""
    );
  });
  return result;
}

function resolveDotPath(obj, path) {
  if (!obj || !path) return undefined;
  const keys = path.split(".");
  let current = obj;
  for (const key of keys) {
    if (!current || typeof current !== "object") return undefined;
    current = current[key];
  }
  return typeof current === "string" ? current : undefined;
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem("unisphere_lang");
      return ["en", "hi", "es"].includes(saved) ? saved : "en";
    } catch {
      return "en";
    }
  });

  const [isTranslating, setIsTranslating] = useState(false);
  const [dynamicTick, setDynamicTick] = useState(0);

  const requestedSetRef = useRef(new Set());
  const pendingCountRef = useRef(0);
  const refreshTimerRef = useRef(null);

  // Precompute reverse lookups (English string -> Localized string)
  const flatLookups = useMemo(() => ({
    hi: buildFlatLookup(translations.en, translations.hi),
    es: buildFlatLookup(translations.en, translations.es)
  }), []);

  const setLanguage = useCallback((nextLang) => {
    const valid = ["en", "hi", "es"].includes(nextLang) ? nextLang : "en";
    if (i18n.language !== valid) {
      i18n.changeLanguage(valid);
    }
    setLangState(valid);
  }, []);

  // Keep localStorage, html[lang], and i18n in sync
  useEffect(() => {
    try {
      localStorage.setItem("unisphere_lang", lang);
      document.documentElement.setAttribute("lang", lang);
      if (i18n.language !== lang) {
        i18n.changeLanguage(lang);
      }
    } catch (e) {
      console.warn("Unable to save language preference", e);
    }
  }, [lang]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      setDynamicTick((tick) => tick + 1);
    }, 80);
  }, []);

  const queueApiTranslation = useCallback((sourceText, targetLang, optionalI18nPath = null) => {
    const trimmed = typeof sourceText === "string" ? sourceText.trim() : "";
    if (!trimmed || targetLang === "en" || !/[a-zA-Z]/.test(trimmed)) return;

    const reqKey = `${targetLang}::${trimmed}`;
    if (requestedSetRef.current.has(reqKey)) return;
    requestedSetRef.current.add(reqKey);

    queueMicrotask(() => {
      pendingCountRef.current += 1;
      setIsTranslating(true);

      translationService
        .translate(trimmed, targetLang)
        .then((translated) => {
          if (translated && translated !== trimmed) {
            if (optionalI18nPath && i18n.isInitialized) {
              i18n.addResource(targetLang, "translation", optionalI18nPath, translated);
            }
            scheduleRefresh();
          }
        })
        .finally(() => {
          pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
          if (pendingCountRef.current === 0) {
            setIsTranslating(false);
          }
        });
    });
  }, [scheduleRefresh]);

  /**
   * Key-based translation helper integrated with react-i18next + MyMemory REST API.
   * 1. Looks up key in active i18next / static translations bundle
   * 2. Falls back to dynamic cache or triggers live API translation for missing keys
   * 3. Interpolates {param} tokens
   */
  const t = useCallback((path, fallback = "", params = {}) => {
    // Subscribe to dynamicTick so dynamically fetched API translations re-render consumers
    void dynamicTick;

    let actualFallback = fallback;
    let actualParams = params;

    if (typeof fallback === "object" && fallback !== null) {
      actualParams = fallback;
      actualFallback = "";
    }

    // 1. Check active target language in i18next (including live-injected API resources)
    if (i18n.isInitialized && path && i18n.exists(path, { lng: lang })) {
      const i18nVal = i18n.t(path, { lng: lang, ...actualParams });
      if (typeof i18nVal === "string" && i18nVal !== path) {
        return interpolateParams(i18nVal, actualParams);
      }
    }

    // 2. Check structured static dictionary for lang
    const directVal = resolveDotPath(translations[lang], path);
    if (directVal !== undefined) {
      return interpolateParams(directVal, actualParams);
    }

    // 3. Determine English source template
    const englishVal = resolveDotPath(translations.en, path) || actualFallback || path;

    // 4. If target language isn't English, try flat lookup, dynamic cache, or queue live API translation
    if (lang !== "en" && typeof englishVal === "string" && englishVal !== path) {
      const trimmedEn = englishVal.trim();

      // Flat lookup match
      const flatMatch = flatLookups[lang]?.get(trimmedEn);
      if (flatMatch) {
        return interpolateParams(flatMatch, actualParams);
      }

      // Dynamic API cache match
      const cached = translationService.getCached(trimmedEn, lang);
      if (cached) {
        if (i18n.isInitialized && path) {
          i18n.addResource(lang, "translation", path, cached);
        }
        return interpolateParams(cached, actualParams);
      }

      // Queue live API translation (skip templates with {placeholders} unless pure text)
      if (!trimmedEn.includes("{")) {
        queueApiTranslation(trimmedEn, lang, path);
      }
    }

    return interpolateParams(englishVal, actualParams);
  }, [lang, dynamicTick, flatLookups, queueApiTranslation]);

  /**
   * Local-only translation helper that never triggers external API requests.
   * Safe for content where static dictionary matching is optional and external APIs must be avoided.
   */
  const tl = useCallback((text) => {
    if (!text || typeof text !== "string" || lang === "en") return text;
    const trimmed = text.trim();
    if (!trimmed) return text;
    return flatLookups[lang]?.get(trimmed) || text;
  }, [lang, flatLookups]);

  /**
   * Dynamic string translation helper for arbitrary UI text, cards, notices, FAQs, etc.
   * Uses instant flat lookup -> memory/localStorage cache -> live MyMemory REST API.
   */
  const td = useCallback((text) => {
    void dynamicTick;
    if (!text || typeof text !== "string" || lang === "en") return text;

    const trimmed = text.trim();
    if (!trimmed || !/[a-zA-Z]/.test(trimmed)) return text;

    const flatMatch = flatLookups[lang]?.get(trimmed);
    if (flatMatch) return flatMatch;

    const cached = translationService.getCached(trimmed, lang);
    if (cached) return cached;

    queueApiTranslation(trimmed, lang);
    return text;
  }, [lang, dynamicTick, flatLookups, queueApiTranslation]);

  /**
   * Async dynamic translation method for imperative workflows
   */
  const translateDynamic = useCallback(async (text, targetLang = null) => {
    const target = targetLang || lang;
    if (!text || target === "en") return text;

    setIsTranslating(true);
    try {
      const translated = await translationService.translate(text, target);
      scheduleRefresh();
      return translated;
    } finally {
      setIsTranslating(false);
    }
  }, [lang, scheduleRefresh]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLanguage,
        t,
        td,
        tl,
        translateDynamic,
        isTranslating,
        languages: SUPPORTED_LANGUAGES,
        i18n
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    return {
      lang: "en",
      setLanguage: () => {},
      t: (path, fallback = "", params = {}) =>
        interpolateParams(typeof fallback === "string" && fallback ? fallback : path, params),
      td: (text) => text,
      tl: (text) => text,
      translateDynamic: async (text) => text,
      isTranslating: false,
      languages: SUPPORTED_LANGUAGES,
      i18n
    };
  }
  return context;
}

/**
 * Convenience component for translating inline dynamic text blocks cleanly
 */
export function AutoText({ children }) {
  const { td } = useLanguage();
  if (typeof children !== "string") return children;
  return td(children);
}

/**
 * Custom hook to dynamically translate a text value when language changes.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useDynamicText(text) {
  const { td } = useLanguage();
  return td(text);
}
