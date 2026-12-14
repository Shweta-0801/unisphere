/**
 * Official Jitsi Meet External API script loader.
 * Reference: https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-iframe/
 */

export const JITSI_DOMAIN = "meet.jit.si";
export const JITSI_EXTERNAL_API_URL = `https://${JITSI_DOMAIN}/external_api.js`;

let loaderPromise = null;

export function loadJitsiExternalApi(timeoutMs = 10000) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Jitsi Meet API can only load in a browser environment."));
  }

  if (typeof window.JitsiMeetExternalAPI === "function") {
    return Promise.resolve(window.JitsiMeetExternalAPI);
  }

  if (loaderPromise) {
    return loaderPromise;
  }

  loaderPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(`script[src="${JITSI_EXTERNAL_API_URL}"]`);

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        loaderPromise = null;
        reject(new Error("Timed out loading Jitsi Meet IFrame API from meet.jit.si."));
      }
    }, timeoutMs);

    const handleReady = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof window.JitsiMeetExternalAPI === "function") {
        resolve(window.JitsiMeetExternalAPI);
      } else {
        loaderPromise = null;
        reject(new Error("Jitsi Meet IFrame API script loaded, but JitsiMeetExternalAPI is unavailable."));
      }
    };

    const handleFailure = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      loaderPromise = null;
      reject(
        new Error(
          "Could not load Jitsi Meet External API (check network connectivity or browser tracker blocking)."
        )
      );
    };

    if (existingScript) {
      existingScript.addEventListener("load", handleReady, { once: true });
      existingScript.addEventListener("error", handleFailure, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = JITSI_EXTERNAL_API_URL;
    script.async = true;
    script.addEventListener("load", handleReady, { once: true });
    script.addEventListener("error", handleFailure, { once: true });
    document.head.appendChild(script);
  });

  return loaderPromise;
}
