import {
  CreditCard,
  XCircle,
  CheckCircle,
  Loader2,
  ExternalLink,
  BookOpen
} from "lucide-react";
import {
  getConfiguredRazorpayKeyId,
  useRazorpayCheckout
} from "../../hooks/useRazorpayCheckout";

const RESULT_COPY = {
  preparing: {
    title: "Preparing Razorpay Checkout",
    text: "Loading Razorpay's Test Mode Checkout popup...",
    Icon: Loader2
  },
  checkout_open: {
    title: "Razorpay Test Mode Checkout Open",
    text: "Complete the test payment inside the Razorpay window to unlock this note immediately.",
    Icon: Loader2
  },
  redirecting: {
    title: "Hosted Payment Page Open",
    text: "Complete the test payment on Razorpay's hosted page.",
    Icon: Loader2
  },
  success: {
    title: "Payment Captured & Note Unlocked",
    text: "Razorpay Test Mode payment succeeded and this note is now Purchased in your account (frontend-only demo; no server-side signature verification).",
    Icon: CheckCircle
  },
  failed: {
    title: "Payment Not Completed",
    text: "The note remains locked. Please try again or use the hosted page option.",
    Icon: XCircle
  },
  cancelled: {
    title: "Checkout Cancelled",
    text: "No purchase was recorded. The note remains locked.",
    Icon: XCircle
  }
};

export default function PaymentDemoModal({
  note,
  order,
  user,
  onStatus,
  onCancel,
  onConfirmDemo,
  onAccessUnlocked
}) {
  const { openCheckout, resetCheckout } = useRazorpayCheckout();

  if (!note || !order) return null;

  const hasStandardKey = Boolean(getConfiguredRazorpayKeyId());
  const seller = note.uploadedBy || note.seller || "Campus Contributor";
  const status = order.status;
  const result = RESULT_COPY[status];
  const isWaitingInline = status === "preparing" || status === "checkout_open";
  const isRedirecting = status === "redirecting";
  const isSuccess = status === "success";
  const isFailed = status === "failed";

  const handlePayment = (options = {}) =>
    openCheckout({
      note,
      user,
      orderId: order.id,
      mode: options.mode || "auto",
      target: options.target || "new-tab",
      onStatus
    });

  const handleClose = () => {
    resetCheckout();
    onCancel?.();
  };

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onClick={isRedirecting || isWaitingInline ? undefined : handleClose}
    >
      <section
        className="payment-demo-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-demo-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="payment-demo-heading">
          <CreditCard size={20} aria-hidden="true" />
          <div>
            <span className="payment-demo-badge">
              Razorpay Test Mode · frontend-only demo
            </span>
            <h2 id="payment-demo-title">Order summary</h2>
          </div>
        </div>

        <div className="payment-demo-summary">
          {note.coverImage && (
            <img className="payment-demo-cover" src={note.coverImage} alt="" />
          )}
          <div>
            <span>Note</span>
            <strong>{note.title}</strong>
          </div>
          <div>
            <span>Seller</span>
            <strong>{seller}</strong>
          </div>
          <div>
            <span>Amount</span>
            <strong>₹{Number(note.price).toFixed(2)}</strong>
          </div>
        </div>

        {!result && (
          <>
            <p className="payment-demo-notice">
              {hasStandardKey
                ? "Razorpay Standard Checkout (Test Mode) will open directly inside UniSphere and unlock this note automatically as soon as your test payment succeeds."
                : "You will be taken to Razorpay's hosted Test Mode Payment Page."}
              {" "}This is a frontend-only demo without backend HMAC signature verification.
            </p>
            <div className="payment-demo-actions">
              <button type="button" className="btn-cancel" onClick={handleClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-action-primary"
                onClick={() => handlePayment({ mode: "auto" })}
              >
                Continue to Payment
              </button>
            </div>
          </>
        )}

        {result && (
          <div
            className={`payment-demo-result ${
              isSuccess ? "success" : isWaitingInline || isRedirecting ? "pending" : "failed"
            }`}
            role="status"
          >
            <result.Icon size={22} aria-hidden="true" />
            <div>
              <strong>{result.title}</strong>
              <p>{order.message || result.text}</p>
              {order.paymentId && <p>Payment ID: {order.paymentId}</p>}
            </div>
          </div>
        )}

        {result && !isRedirecting && !isWaitingInline && (
          <div className="payment-demo-actions">
            {isFailed && import.meta.env.VITE_RAZORPAY_PAYMENT_PAGE_URL && (
              <button
                type="button"
                className="btn-cancel"
                onClick={() => handlePayment({ mode: "hosted", target: "new-tab" })}
              >
                <ExternalLink size={14} aria-hidden="true" /> Try Hosted Page
              </button>
            )}
            <button
              type="button"
              className={isSuccess && onAccessUnlocked ? "btn-cancel" : "btn-action-primary"}
              onClick={handleClose}
            >
              Close
            </button>
            {isSuccess && onAccessUnlocked && (
              <button
                type="button"
                className="btn-action-primary"
                onClick={() => onAccessUnlocked(note)}
              >
                <BookOpen size={14} aria-hidden="true" /> Open Unlocked Note
              </button>
            )}
          </div>
        )}

        {isWaitingInline && (
          <div className="payment-demo-actions">
            <button type="button" className="btn-cancel" onClick={handleClose}>
              Cancel
            </button>
          </div>
        )}

        {isRedirecting && (
          <>
            <p className="payment-demo-notice">
              Razorpay is open in another tab. If Razorpay&apos;s Test Mode page
              stays on &quot;Payment Successful&quot; with loading dots, click{" "}
              <strong>I Completed Payment — Unlock Demo Note</strong> below.
            </p>
            <div className="payment-demo-actions">
              <button type="button" className="btn-cancel" onClick={handleClose}>
                Close
              </button>
              <button
                type="button"
                className="btn-cancel"
                onClick={() => handlePayment({ mode: "hosted", target: "same-tab" })}
              >
                Open in This Tab Instead
              </button>
              <button
                type="button"
                className="btn-action-primary"
                onClick={onConfirmDemo}
              >
                I Completed Payment — Unlock Demo Note
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
