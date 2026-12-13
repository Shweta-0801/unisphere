import { AlertTriangle, CreditCard, XCircle } from "lucide-react";
import { useRazorpayCheckout } from "../../hooks/useRazorpayCheckout";

const RESULT_COPY = {
  callback_unverified: {
    title: "Callback received — unverified",
    text: "Razorpay returned payment details, but UniSphere cannot verify them without a trusted server. The note remains locked.",
    Icon: AlertTriangle
  },
  failed: { title: "Payment failed", text: "The note remains locked.", Icon: XCircle },
  cancelled: { title: "Checkout cancelled", text: "No payment was recorded and the note remains locked.", Icon: XCircle },
  verification_unavailable: {
    title: "Verification unavailable",
    text: "A secure order and signature verification service must be connected before this note can be unlocked.",
    Icon: AlertTriangle
  }
};

export default function PaymentDemoModal({ note, order, user, onStatus, onCancel }) {
  const { openCheckout } = useRazorpayCheckout();
  if (!note || !order) return null;

  const seller = note.uploadedBy || note.seller || "Campus Contributor";
  const result = RESULT_COPY[order.status];
  const isPreparing = order.status === "preparing";

  return (
    <div className="modal-overlay" role="presentation" onClick={isPreparing ? undefined : onCancel}>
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
            <span className="payment-demo-badge">Razorpay Test Mode · frontend demonstration</span>
            <h2 id="payment-demo-title">Order summary</h2>
          </div>
        </div>

        <div className="payment-demo-summary">
          {note.coverImage && <img className="payment-demo-cover" src={note.coverImage} alt="" />}
          <div>
            <span>Note</span>
            <strong>{note.title}</strong>
          </div>
          <div>
            <span>Seller</span>
            <strong>{seller}</strong>
          </div>
          <div>
            <span>Total</span>
            <strong>₹{note.price}</strong>
          </div>
        </div>

        {!result ? (
          <>
            <p className="payment-demo-notice">
              This test checkout never unlocks a paid note from a browser callback. A server-created
              Razorpay order and server-side signature verification are required for secure delivery.
            </p>
            <div className="payment-demo-actions">
              <button type="button" className="btn-cancel" disabled={isPreparing} onClick={onCancel}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-action-primary"
                disabled={isPreparing}
                onClick={() => openCheckout({ note, user, orderId: order.razorpayOrderId, onStatus })}
              >
                {isPreparing ? "Preparing Checkout…" : "Continue to Payment"}
              </button>
            </div>
          </>
        ) : (
          <div className="payment-demo-result failed" role="status">
            <result.Icon size={20} aria-hidden="true" />
            <div>
              <strong>{result.title}</strong>
              <p>{order.message || result.text}</p>
              {order.paymentId && <p>Payment ID: {order.paymentId}</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
