/**
 * UniSphere Centralized Translation Service
 * Combines in-memory & localStorage caching, request deduplication, concurrency throttling,
 * and an external Translation REST API (MyMemory) with local dictionary fallbacks.
 * Runs 100% in the frontend - zero backend required.
 */

// Decode basic HTML entities that may be returned by translation services
function decodeEntities(encodedString) {
  if (typeof encodedString !== "string") return encodedString;
  const translateMap = {
    "&amp;": "&",
    "&quot;": '"',
    "&#039;": "'",
    "&#39;": "'",
    "&lt;": "<",
    "&gt;": ">"
  };
  return encodedString.replace(/&(?:amp|quot|#039|#39|lt|gt);/g, (match) => translateMap[match] || match);
}

class TranslationService {
  constructor() {
    this.memoryCache = new Map();
    this.inFlightRequests = new Map();
    this.queue = [];
    this.activeWorkers = 0;
    this.maxConcurrent = 3;
    this.loadCacheFromStorage();
  }

  getStorageKey(targetLang) {
    return `unisphere_trans_cache_${targetLang}`;
  }

  loadCacheFromStorage() {
    try {
      ["hi", "es"].forEach((lang) => {
        const raw = localStorage.getItem(this.getStorageKey(lang));
        if (raw) {
          const parsed = JSON.parse(raw);
          Object.entries(parsed).forEach(([text, translation]) => {
            this.memoryCache.set(`en:${lang}:${text}`, translation);
          });
        }
      });
    } catch (e) {
      console.warn("[TranslationService] Failed to load cache from storage:", e);
    }
  }

  saveToStorage(targetLang, text, translation) {
    try {
      const storageKey = this.getStorageKey(targetLang);
      const raw = localStorage.getItem(storageKey);
      const data = raw ? JSON.parse(raw) : {};
      data[text] = translation;
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      // localStorage may be full or disabled; safely ignore
    }
  }

  getCached(text, targetLang) {
    if (!text || targetLang === "en") return text;
    return this.memoryCache.get(`en:${targetLang}:${text}`) || null;
  }

  setCache(text, targetLang, translation) {
    if (!text || !translation) return;
    this.memoryCache.set(`en:${targetLang}:${text}`, translation);
    this.saveToStorage(targetLang, text, translation);
  }

  /**
   * Translates a single string dynamically via MyMemory REST API.
   * If already cached or in-flight, reuses the result.
   */
  async translate(text, targetLang = "es") {
    if (!text || typeof text !== "string" || !text.trim()) return text;
    if (targetLang === "en") return text;

    const trimmed = text.trim();
    const cacheKey = `en:${targetLang}:${trimmed}`;

    // 1. Check memory / localStorage cache
    const cached = this.getCached(trimmed, targetLang);
    if (cached) return cached;

    // 2. Check in-flight requests (deduplication)
    if (this.inFlightRequests.has(cacheKey)) {
      return this.inFlightRequests.get(cacheKey);
    }

    // 3. Queue the request
    const promise = new Promise((resolve) => {
      this.queue.push({
        text: trimmed,
        targetLang,
        resolve: (val) => {
          this.inFlightRequests.delete(cacheKey);
          resolve(val);
        }
      });
      this.processQueue();
    });

    this.inFlightRequests.set(cacheKey, promise);
    return promise;
  }

  async processQueue() {
    if (this.activeWorkers >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    this.activeWorkers++;
    const { text, targetLang, resolve } = this.queue.shift();

    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${targetLang}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }

      const data = await response.json();
      let translatedText = data?.responseData?.translatedText;

      if (translatedText && data.responseStatus === 200) {
        translatedText = decodeEntities(translatedText);
        // Do not cache warning messages or unchanged identical uppercase errors from API
        if (!translatedText.includes("MYMEMORY WARNING:") && !translatedText.includes("QUERY LENGTH LIMIT EXCEEDED")) {
          this.setCache(text, targetLang, translatedText);
          resolve(translatedText);
          return;
        }
      }

      // Fallback to original text if API failed or returned warning
      resolve(text);
    } catch (err) {
      console.warn(`[TranslationService] API request failed for "${text}":`, err.message);
      // Fallback safely to original text
      resolve(text);
    } finally {
      this.activeWorkers--;
      this.processQueue();
    }
  }

  /**
   * Batch translate multiple strings with caching and deduplication
   */
  async translateBatch(texts = [], targetLang = "es") {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    if (targetLang === "en") return texts;

    return Promise.all(texts.map((t) => this.translate(t, targetLang)));
  }

  /**
   * Clear in-memory and local storage translation cache
   */
  clearCache() {
    this.memoryCache.clear();
    try {
      ["hi", "es"].forEach((lang) => localStorage.removeItem(this.getStorageKey(lang)));
    } catch {
      // ignore
    }
  }
}

export const translationService = new TranslationService();
