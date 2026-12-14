import {
  CreditCard,
  XCircle,
  CheckCircle,
  Loader2
} from "lucide-react";
import { useRazorpayCheckout } from "../../hooks/useRazorpayCheckout";

const RESULT_COPY = {
  redirecting: {
    title: "Opening Razorpay Checkout",
    text: "You are being redirected to Razorpay's hosted Test Mode payment page.",
    Icon: Loader2
  },
  success: {
    title: "Demo payment completed",
    text: "Razorpay returned you to UniSphere. This frontend-only demo has unlocked the note locally; payment has not been server-verified.",
    Icon: CheckCircle
  },
  failed: {
    title: "Checkout could not be opened",
    text: "The note remains locked. Please check the Razorpay Payment Page configuration and try again.",
    Icon: XCircle
  },
  cancelled: {
    title: "Checkout cancelled",
    text: "No demo purchase was recorded. The note remains locked.",
    Icon: XCircle
  }
};

export default function PaymentDemoModal({
  note,
  order,
  user,
  onStatus,
  onCancel
}) {
  const { openCheckout } = useRazorpayCheckout();

  if (!note || !order) return null;

  const seller = note.uploadedBy || note.seller || "Campus Contributor";
  const status = order.status;
  const result = RESULT_COPY[status];
  const isRedirecting = status === "redirecting";
  const isSuccess = status === "success";

  const handlePayment = () => openCheckout({ note, user, onStatus });

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onClick={isRedirecting ? undefined : onCancel}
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
            <span>Amount (prefilled)</span>
            <strong>₹{Number(note.price).toFixed(2)}</strong>
          </div>
        </div>

        {!result && (
          <>
            <p className="payment-demo-notice">
              The selected note price will be prefilled on Razorpay's hosted
              Payment Page. The amount field is customer-editable. This is a
              frontend-only demonstration; UniSphere cannot securely verify
              the payment without a backend.
            </p>
            <div className="payment-demo-actions">
              <button type="button" className="btn-cancel" onClick={onCancel}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-action-primary"
                onClick={handlePayment}
              >
                Continue to Payment
              </button>
            </div>
          </>
        )}

        {result && (
          <div
            className={`payment-demo-result ${isSuccess ? "success" : "failed"}`}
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

        {result && !isRedirecting && (
          <div className="payment-demo-actions">
            <button
              type="button"
              className="btn-action-primary"
              onClick={onCancel}
            >
              {isSuccess ? "Continue" : "Close"}
            </button>
          </div>
        )}

        {isRedirecting && (
          <div className="payment-demo-actions">
            <button type="button" className="btn-action-primary" disabled>
              <Loader2 size={16} /> Redirecting to Razorpay...
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
