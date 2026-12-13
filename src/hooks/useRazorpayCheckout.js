import { useCallback, useRef } from "react";

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();

  const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", () => reject(new Error("Razorpay Checkout could not be loaded.")), {
        once: true
      });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded. Check your connection."));
    document.head.appendChild(script);
  });
}

/**
 * Loads Razorpay Standard Checkout once and exposes a client-only launch point.
 * A real checkout must receive an order ID from a trusted server; this hook
 * deliberately refuses to manufacture one on the frontend.
 */
export function useRazorpayCheckout() {
  const isOpeningRef = useRef(false);

  const openCheckout = useCallback(async ({ note, user, orderId, onStatus }) => {
    if (isOpeningRef.current) return;

    const amount = Math.round(Number(note?.price) * 100);
    if (!note?.title || !Number.isSafeInteger(amount) || amount <= 0) {
      onStatus?.("failed", { message: "The note price is invalid. Checkout was not opened." });
      return;
    }

    const key = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!key) {
      onStatus?.("verification_unavailable", {
        message: "Razorpay Test Key ID is missing. Set VITE_RAZORPAY_KEY_ID and restart Vite."
      });
      return;
    }

    if (!orderId) {
      onStatus?.("verification_unavailable", {
        message:
          "A server-created Razorpay order is required before Checkout can open. No order was created and the note remains locked."
      });
      return;
    }

    try {
      onStatus?.("preparing");
      await loadRazorpayScript();
      if (!window.Razorpay) throw new Error("Razorpay Checkout is unavailable after the script loaded.");

      isOpeningRef.current = true;
      let callbackReceived = false;
      const checkout = new window.Razorpay({
        key,
        amount,
        currency: "INR",
        name: "UniSphere",
        description: note.title,
        order_id: orderId,
        prefill: {
          name: user?.name || "",
          email: user?.email || ""
        },
        notes: {
          note_title: note.title,
          seller: note.uploadedBy || note.seller || "Campus Contributor",
          source: "unisphere_frontend_demo"
        },
        theme: { color: "#6B1E2D" },
        modal: {
          ondismiss: () => {
            if (!callbackReceived) onStatus?.("cancelled", { message: "Checkout was cancelled." });
            isOpeningRef.current = false;
          }
        },
        handler: (response) => {
          callbackReceived = true;
          isOpeningRef.current = false;
          onStatus?.("callback_unverified", {
            paymentId: response?.razorpay_payment_id || "",
            razorpayOrderId: response?.razorpay_order_id || "",
            signature: response?.razorpay_signature || ""
          });
        }
      });

      checkout.on("payment.failed", (response) => {
        callbackReceived = true;
        isOpeningRef.current = false;
        onStatus?.("failed", {
          message: response?.error?.description || "Razorpay reported that the payment failed.",
          paymentId: response?.error?.metadata?.payment_id || "",
          razorpayOrderId: response?.error?.metadata?.order_id || ""
        });
      });
      checkout.open();
    } catch (error) {
      isOpeningRef.current = false;
      onStatus?.("failed", { message: error?.message || "Checkout could not be opened." });
    }
  }, []);

  return { openCheckout };
}
