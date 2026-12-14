import { useState } from "react";
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Heart,
  Info,
  Share2,
  ShieldAlert,
  ShoppingBag,
  Star,
  XCircle
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { VERIFICATION_STATUSES, formatUploadDate } from "../../utils/notesFileStore";

const STATUS_BADGE_META = {
  [VERIFICATION_STATUSES.VERIFIED]: {
    label: "Verified",
    className: "status-pill status-verified",
    Icon: CheckCircle2
  },
  [VERIFICATION_STATUSES.PENDING]: {
    label: "Pending",
    className: "status-pill status-pending",
    Icon: Clock
  },
  [VERIFICATION_STATUSES.REJECTED]: {
    label: "Rejected",
    className: "status-pill status-rejected",
    Icon: XCircle
  }
};

export default function NoteCard({
  note,
  isDownloaded,
  isPurchased,
  isFavourite,
  canVerify,
  onPreview,
  onDownload,
  onPurchase,
  onOpenDetails,
  onToggleFavourite,
  onShare,
  onVerificationChange
}) {
  const { td } = useLanguage();
  const [copied, setCopied] = useState(false);

  const verificationStatus = note.verificationStatus || VERIFICATION_STATUSES.VERIFIED;
  const statusMeta =
    STATUS_BADGE_META[verificationStatus] || STATUS_BADGE_META[VERIFICATION_STATUSES.PENDING];
  const StatusIcon = statusMeta.Icon;
  const isRejected = verificationStatus === VERIFICATION_STATUSES.REJECTED;
  const uploaderName = note.uploadedBy || note.seller || "Student Peer";
  const formattedDate = formatUploadDate(note.uploadDate);
  const isPaid = Number(note.price) > 0;
  const hasUnlockedPaid = !isPaid || Boolean(isPurchased);

  const handleShareClick = (e) => {
    e.stopPropagation();
    if (onShare) {
      onShare(note);
    } else {
      navigator.clipboard?.writeText?.(`UniSphere Notes: ${note.title} (${note.subject})`);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <article className={`note-item-card ${isRejected ? "note-card-rejected" : ""}`}>
      {note.coverImage && (
        <div className="note-card-cover-wrap">
          <img
            src={note.coverImage}
            alt={`${note.title} cover`}
            className="note-card-cover-img"
          />
          <span className={`cover-price-chip ${isPaid && isPurchased ? "purchased" : isPaid ? "paid" : "free"}`}>
            {isPaid && isPurchased ? "✓ Purchased" : isPaid ? `₹${note.price}` : "Free"}
          </span>
        </div>
      )}

      {/* Top Banner with Subject, Category, Semester, Price, and Favourite */}
      <div className="note-card-banner">
        <div className="card-top-tags">
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <span className="subj-tag">{td(note.subject)}</span>
            {note.category && <span className="tc-cat-badge">{note.category}</span>}
            {note.semester && (
              <span className="spec-tag">🎓 {td(note.semester)}</span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {!note.coverImage && (
              <span className={`price-tag-pill ${isPaid && isPurchased ? "purchased" : isPaid ? "paid" : "free"}`}>
                {isPaid && isPurchased ? "✓ Purchased" : isPaid ? `₹${note.price}` : "Free"}
              </span>
            )}
            {onToggleFavourite && (
              <button
                type="button"
                className={`btn-card-fav ${isFavourite ? "active" : ""}`}
                aria-pressed={Boolean(isFavourite)}
                aria-label={isFavourite ? `Remove ${note.title} from favourites` : `Save ${note.title} to favourites`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavourite(note.id);
                }}
              >
                <Heart size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="note-title-status-row">
          <h3 className="note-title">
            {onOpenDetails ? (
              <button
                type="button"
                className="note-title-link-btn"
                onClick={() => onOpenDetails(note)}
              >
                {td(note.title)}
              </button>
            ) : (
              td(note.title)
            )}
          </h3>
          <span className={statusMeta.className} title={`Verification status: ${statusMeta.label}`}>
            <StatusIcon size={12} aria-hidden="true" />
            <span>{td(statusMeta.label)}</span>
          </span>
        </div>

        {note.topic && (
          <p className="note-topic">
            <strong>{td("Topics:")}</strong> {td(note.topic)}
          </p>
        )}
        {note.description && <p className="note-description">{td(note.description)}</p>}

        {isRejected && note.rejectionReason && (
          <p className="note-rejection-reason" role="note">
            <ShieldAlert size={12} aria-hidden="true" />
            <span>{note.rejectionReason}</span>
          </p>
        )}

        {/* Quick-scan metadata pills */}
        <div className="note-specs-strip" style={{ marginTop: "10px", flexWrap: "wrap" }}>
          <span className="spec-tag">📄 {note.fileFormat || "PDF"}</span>
          {note.pages && (
            <span className="spec-tag">
              <FileText size={11} style={{ display: "inline", marginRight: "3px" }} aria-hidden="true" />
              {note.pages} {td("Pages")}
            </span>
          )}
          {note.fileSizeLabel && <span className="spec-tag">💾 {note.fileSizeLabel}</span>}
          <span className="spec-tag" title="Upload date">
            <Calendar size={11} style={{ display: "inline", marginRight: "3px" }} aria-hidden="true" />
            {formattedDate}
          </span>
          <span className="spec-tag spec-tag-rating">
            <Star
              size={11}
              style={{ display: "inline", marginRight: "3px", fill: "#D97706", color: "#D97706" }}
              aria-hidden="true"
            />
            {note.reviews > 0 ? `${note.rating.toFixed(1)} (${note.reviews})` : "New (0)"}
          </span>
        </div>
      </div>

      {/* Author and Contributor Info */}
      <div className="note-author-strip">
        <div className="author-info" style={{ marginBottom: 0 }}>
          <span className="author-initial" aria-hidden="true">
            {uploaderName.charAt(0).toUpperCase()}
          </span>
          <div style={{ flex: 1 }}>
            <span className="author-name">
              {uploaderName}{" "}
              {verificationStatus === VERIFICATION_STATUSES.VERIFIED && (
                <span className="verified-icon" title="Verified Resource">
                  ✓
                </span>
              )}
            </span>
            <span className="author-college">
              {note.sellerCollege || "Campus Contributor"} · {formattedDate}
            </span>
          </div>

          <button
            type="button"
            onClick={handleShareClick}
            className="btn-card-preview"
            style={{
              padding: "4px 8px",
              fontSize: "11px",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
            aria-label={`Share reference for ${note.title}`}
          >
            <Share2 size={12} aria-hidden="true" />
            <span>{copied ? td("Copied!") : td("Share")}</span>
          </button>
        </div>
      </div>

      {/* Faculty-Only Verification Moderation Strip */}
      {canVerify && onVerificationChange && (
        <div
          className="note-verify-bar"
          role="group"
          aria-label={`Verification controls for ${note.title}`}
        >
          <span className="verify-bar-label">Faculty Review:</span>
          <div className="verify-bar-actions">
            <button
              type="button"
              onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.VERIFIED)}
              disabled={verificationStatus === VERIFICATION_STATUSES.VERIFIED}
              className={`btn-verify-action verify ${
                verificationStatus === VERIFICATION_STATUSES.VERIFIED ? "active" : ""
              }`}
            >
              Verify
            </button>
            <button
              type="button"
              onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.PENDING)}
              disabled={verificationStatus === VERIFICATION_STATUSES.PENDING}
              className={`btn-verify-action pending ${
                verificationStatus === VERIFICATION_STATUSES.PENDING ? "active" : ""
              }`}
            >
              Pending
            </button>
            <button
              type="button"
              onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.REJECTED)}
              disabled={verificationStatus === VERIFICATION_STATUSES.REJECTED}
              className={`btn-verify-action reject ${
                verificationStatus === VERIFICATION_STATUSES.REJECTED ? "active" : ""
              }`}
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="note-card-bottom">
        <div className="card-btn-grid card-btn-grid-3">
          <button
            type="button"
            onClick={() => onPreview(note)}
            className="btn-card-preview"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
          >
            <BookOpen size={13} aria-hidden="true" />
            <span>{td("Preview")}</span>
          </button>

          {onOpenDetails && (
            <button
              type="button"
              onClick={() => onOpenDetails(note)}
              className="btn-card-preview"
              style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
            >
              <Info size={13} aria-hidden="true" />
              <span>{td("Details")}</span>
            </button>
          )}

          {!isRejected && isPaid && !hasUnlockedPaid && onPurchase ? (
            <button
              type="button"
              onClick={() => onPurchase(note)}
              className="btn-card-action btn-card-purchase"
              style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
            >
              <ShoppingBag size={13} aria-hidden="true" />
              <span>Purchase ₹{note.price}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDownload(note)}
              disabled={isRejected}
              className={`btn-card-action ${isDownloaded || (isPaid && isPurchased) ? "owned" : ""} ${
                isRejected ? "disabled-rejected" : ""
              }`}
              style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
              title={
                isRejected
                  ? "Rejected notes cannot be downloaded"
                  : `Download ${note.fileName || note.title}`
              }
            >
              {isRejected ? (
                <span>{td("Rejected")}</span>
              ) : isDownloaded || (isPaid && isPurchased) ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  <span>{isPaid && isPurchased ? td("Purchased · Download") : td("Download")}</span>
                </>
              ) : (
                <>
                  <Download size={13} aria-hidden="true" />
                  <span>{td("Download")}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
