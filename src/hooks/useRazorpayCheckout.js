import { useCallback, useRef } from "react";
import { getStudentUserKey } from "../utils/notesFileStore";

export const PENDING_PURCHASE_KEY = "unisphere_pending_razorpay_demo_purchase_v1";
export const RAZORPAY_DEMO_CHANNEL = "unisphere_razorpay_demo_channel";
export const PENDING_PURCHASE_TTL_MS = 30 * 60 * 1000;
export const RAZORPAY_CHECKOUT_SCRIPT_URL =
  "https://checkout.razorpay.com/v1/checkout.js";

let razorpayScriptPromise = null;

/**
 * Resolves the public Razorpay Key ID from Vite env when valid (never uses Key Secret).
 */
export function getConfiguredRazorpayKeyId() {
  const raw = String(import.meta.env.VITE_RAZORPAY_KEY_ID || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!raw || raw.includes("your_key_id")) return "";
  if (!/^rzp_(test|live)_[A-Za-z0-9_-]+$/i.test(raw)) return "";
  return raw;
}

/**
 * Dynamically loads Razorpay's official Standard Checkout script once and caches the promise.
 * Safely replaces stale or failed <script> tags so repeated attempts never hang.
 */
export function loadRazorpayCheckoutScript(timeoutMs = 12000) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout requires a browser window."));
  }
  if (typeof window.Razorpay === "function") {
    return Promise.resolve(window.Razorpay);
  }
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      `script[src="${RAZORPAY_CHECKOUT_SCRIPT_URL}"]`
    );

    if (existing && existing.dataset?.rzpState !== "loading") {
      existing.remove();
    }

    const timer = window.setTimeout(() => {
      razorpayScriptPromise = null;
      reject(new Error("Timed out while loading Razorpay Checkout."));
    }, timeoutMs);

    const finishSuccess = (scriptEl) => {
      window.clearTimeout(timer);
      if (scriptEl) scriptEl.dataset.rzpState = "loaded";
      if (typeof window.Razorpay === "function") {
        resolve(window.Razorpay);
      } else {
        razorpayScriptPromise = null;
        reject(new Error("Razorpay Checkout loaded without window.Razorpay."));
      }
    };

    const finishError = (scriptEl) => {
      window.clearTimeout(timer);
      if (scriptEl) scriptEl.dataset.rzpState = "error";
      razorpayScriptPromise = null;
      reject(
        new Error(
          "Could not load Razorpay Checkout (https://checkout.razorpay.com/v1/checkout.js). Check internet access or disable script blockers."
        )
      );
    };

    if (existing && existing.dataset?.rzpState === "loading") {
      existing.addEventListener("load", () => finishSuccess(existing), { once: true });
      existing.addEventListener("error", () => finishError(existing), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.dataset.rzpState = "loading";
    script.onload = () => finishSuccess(script);
    script.onerror = () => finishError(script);
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}

/**
 * Resolves and validates the fallback hosted Razorpay Payment Page URL from Vite env.
 */
export function buildHostedPaymentPageUrl(note) {
  const amount = Number(note?.price);
  if (!note?.id || !note?.title || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid note details or price.");
  }

  const paymentPageUrl = String(import.meta.env.VITE_RAZORPAY_PAYMENT_PAGE_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!paymentPageUrl) {
    throw new Error(
      "Razorpay Payment Page URL is missing. Add VITE_RAZORPAY_PAYMENT_PAGE_URL to your .env file."
    );
  }

  let checkoutUrl;
  try {
    checkoutUrl = new URL(paymentPageUrl);
  } catch {
    throw new Error("The Razorpay Payment Page URL in .env is invalid.");
  }

  if (checkoutUrl.protocol !== "https:") {
    throw new Error("The Razorpay Payment Page URL must use HTTPS.");
  }

  checkoutUrl.searchParams.set("amount", amount.toFixed(2));
  return checkoutUrl.toString();
}

/**
 * Launches Razorpay Test Mode Checkout.
 * Primary: Razorpay Standard Checkout (`checkout.js` + `VITE_RAZORPAY_KEY_ID`), which
 * runs inline and invokes `handler(response)` immediately without cross-origin hosted redirects.
 * Explicit fallback: Hosted Payment Page (`mode: "hosted"`) only when Key ID is unconfigured
 * or explicitly chosen by the user.
 */
export function useRazorpayCheckout() {
  const isOpeningRef = useRef(false);

  const resetCheckout = useCallback(() => {
    isOpeningRef.current = false;
  }, []);

  const launchHostedFallback = useCallback(
    ({ note, user, orderId = "", target = "new-tab", onStatus }) => {
      const amount = Number(note?.price);
      const finalUrl = buildHostedPaymentPageUrl(note);

      const pendingPurchase = {
        noteId: String(note.id),
        noteTitle: String(note.title),
        orderId: orderId ? String(orderId) : "",
        amount,
        currency: "INR",
        userKey: getStudentUserKey(user),
        createdAt: Date.now()
      };

      window.localStorage.setItem(
        PENDING_PURCHASE_KEY,
        JSON.stringify(pendingPurchase)
      );

      if (target === "same-tab") {
        onStatus?.("redirecting", {
          note,
          orderId,
          message:
            "Redirecting this tab to Razorpay's hosted Test Mode payment page..."
        });
        window.location.assign(finalUrl);
        return;
      }

      const checkoutWindow = window.open("about:blank", "_blank");
      if (!checkoutWindow) {
        throw new Error(
          "Your browser blocked the Razorpay pop-up tab. Allow pop-ups or click 'Open in This Tab Instead'."
        );
      }

      checkoutWindow.location.replace(finalUrl);
      try {
        checkoutWindow.opener = null;
      } catch {
        // Ignore cross-origin opener restriction
      }

      onStatus?.("redirecting", {
        note,
        orderId,
        message:
          "Razorpay Payment Page opened in a new tab. Complete the payment there, or click 'I Completed Payment' below if Razorpay stays on its confirmation spinner."
      });
    },
    []
  );

  const openCheckout = useCallback(
    async ({ note, user, orderId = "", mode = "auto", target = "new-tab", onStatus }) => {
      if (isOpeningRef.current) return;
      isOpeningRef.current = true;

      try {
        const amount = Number(note?.price);
        if (!note?.id || !note?.title || !Number.isFinite(amount) || amount <= 0) {
          throw new Error("Invalid note details or price.");
        }

        if (mode === "hosted") {
          launchHostedFallback({ note, user, orderId, target, onStatus });
          return;
        }

        const keyId = getConfiguredRazorpayKeyId();
        if (keyId) {
          onStatus?.("preparing", {
            note,
            orderId,
            message: "Loading Razorpay Standard Checkout..."
          });
          const RazorpayCtor = await loadRazorpayCheckoutScript();
          const userKey = getStudentUserKey(user);

          let paymentSucceeded = false;
          let lastFailedError = null;

          const rzp = new RazorpayCtor({
            key: keyId,
            amount: Math.round(amount * 100),
            currency: "INR",
            name: "UniSphere Notes Marketplace",
            description: `${note.title}${note.subject ? ` (${note.subject})` : ""}`,
            prefill: {
              name: user?.name || "UniSphere Student",
              ...(user?.email ? { email: user.email } : {})
            },
            notes: {
              noteId: String(note.id),
              userKey
            },
            theme: {
              color: "#6B1E2D"
            },
            handler: (response) => {
              paymentSucceeded = true;
              window.localStorage.removeItem(PENDING_PURCHASE_KEY);
              onStatus?.("success", {
                note,
                orderId,
                paymentId: response?.razorpay_payment_id || "",
                razorpayOrderId: response?.razorpay_order_id || "",
                signature: response?.razorpay_signature || "",
                message:
                  "Razorpay Test Mode payment captured and note unlocked locally in UniSphere (frontend-only demo; server signature verification disabled)."
              });
            },
            modal: {
              ondismiss: () => {
                if (paymentSucceeded) return;
                if (lastFailedError) {
                  onStatus?.("failed", {
                    note,
                    orderId,
                    paymentId: lastFailedError?.metadata?.payment_id || "",
                    message:
                      lastFailedError?.description ||
                      "Payment failed in Razorpay Test Mode. The note remains locked."
                  });
                } else {
                  onStatus?.("cancelled", {
                    note,
                    orderId,
                    message:
                      "Razorpay checkout was closed before payment completed. The note remains locked."
                  });
                }
              }
            }
          });

          if (typeof rzp.on === "function") {
            rzp.on("payment.failed", (evt) => {
              lastFailedError = evt?.error || {
                description: "Payment attempt failed."
              };
            });
          }

          onStatus?.("checkout_open", {
            note,
            orderId,
            message:
              "Razorpay Test Mode Checkout is open. Complete your test payment in the Razorpay popup to unlock this note immediately."
          });
          rzp.open();
          return;
        }

        // Only use hosted Payment Page when VITE_RAZORPAY_KEY_ID is not configured
        launchHostedFallback({ note, user, orderId, target, onStatus });
      } catch (error) {
        onStatus?.("failed", {
          note,
          orderId,
          message: error?.message || "Razorpay Checkout could not be opened."
        });
      } finally {
        isOpeningRef.current = false;
      }
    },
    [launchHostedFallback]
  );

  return { openCheckout, resetCheckout };
}
