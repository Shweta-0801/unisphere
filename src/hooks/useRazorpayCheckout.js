import { useCallback, useRef } from "react";

const PENDING_PURCHASE_KEY = "unisphere_pending_razorpay_demo_purchase_v1";

/**
 * Frontend-only Razorpay Payment Page redirect.
 * No Key Secret, API order creation, or backend is used here.
 * The return-to-site flow is a demo convenience, NOT payment verification.
 */
export function useRazorpayCheckout() {
  const isOpeningRef = useRef(false);

  const openCheckout = useCallback(async ({ note, user, onStatus }) => {
    if (isOpeningRef.current) return;

    try {
      const amount = Number(note?.price);
      if (
        !note?.id ||
        !note?.title ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        throw new Error("Invalid note details or price.");
      }

      const paymentPageUrl = import.meta.env.VITE_RAZORPAY_PAYMENT_PAGE_URL;
      if (!paymentPageUrl) {
        throw new Error(
          "Razorpay Payment Page URL is missing. Add VITE_RAZORPAY_PAYMENT_PAGE_URL to your .env file and restart Vite."
        );
      }

      let checkoutUrl;
      try {
        checkoutUrl = new URL(paymentPageUrl);
      } catch {
        throw new Error("The Razorpay Payment Page URL in .env is invalid.");
      }

      if (!["https:", "http:"].includes(checkoutUrl.protocol)) {
        throw new Error("The Razorpay Payment Page URL must use HTTPS.");
      }

      // Razorpay Payment Page must have a "Customer Decides Amount" field.
      // Its amount query parameter pre-fills the selected note's current price.
      checkoutUrl.searchParams.set("amount", amount.toFixed(2));

      const pendingPurchase = {
        noteId: String(note.id),
        noteTitle: String(note.title),
        amount,
        currency: "INR",
        userKey: String(user?.rollNo || user?.email || user?.name || "student")
          .trim()
          .toLowerCase(),
        createdAt: Date.now()
      };

      window.localStorage.setItem(
        PENDING_PURCHASE_KEY,
        JSON.stringify(pendingPurchase)
      );

      isOpeningRef.current = true;
      onStatus?.("redirecting", {
        message: "Opening Razorpay hosted Test Mode checkout..."
      });

      // Give React a moment to update the modal before navigating away.
      window.setTimeout(() => {
        window.location.assign(checkoutUrl.toString());
      }, 150);
    } catch (error) {
      isOpeningRef.current = false;
      onStatus?.("failed", {
        message: error?.message || "Razorpay Checkout could not be opened."
      });
    }
  }, []);

  return { openCheckout };
}
