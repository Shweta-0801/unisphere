import { useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Share2,
  ShieldAlert,
  Star,
  XCircle
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { VERIFICATION_STATUSES } from "../../utils/notesFileStore";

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
  canVerify,
  onPreview,
  onDownload,
  onShare,
  onVerificationChange
}) {
  const { td } = useLanguage();
  const [copied, setCopied] = useState(false);

  const verificationStatus = note.verificationStatus || VERIFICATION_STATUSES.VERIFIED;
  const statusMeta = STATUS_BADGE_META[verificationStatus] || STATUS_BADGE_META[VERIFICATION_STATUSES.PENDING];
  const StatusIcon = statusMeta.Icon;
  const isRejected = verificationStatus === VERIFICATION_STATUSES.REJECTED;

  const handleShareClick = (e) => {
    e.stopPropagation();
    if (onShare) {
      onShare(note);
    } else {
      navigator.clipboard?.writeText?.(
        `UniSphere Notes: ${note.title} (${note.subject})`
      );
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <article className={`note-item-card ${isRejected ? "note-card-rejected" : ""}`}>
      {/* Top Banner with Subject, Format, and Verification Status */}
      <div className="note-card-banner">
        <div className="card-top-tags">
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <span className="subj-tag">{td(note.subject)}</span>
            <span className="spec-tag">
              📄 {note.fileExtension ? note.fileExtension.replace(".", "").toUpperCase() : "PDF"} · {td(note.semester || "4th Sem")}
            </span>
          </div>
          <span className={statusMeta.className} title={`Verification status: ${statusMeta.label}`}>
            <StatusIcon size={12} aria-hidden="true" />
            <span>{td(statusMeta.label)}</span>
          </span>
        </div>

        <h3 className="note-title">{td(note.title)}</h3>
        {note.topic && (
          <p className="note-topic">
            <strong>🎯 {td("Focus:")}</strong> {td(note.topic)}
          </p>
        )}
        {note.description && (
          <p className="note-description">{td(note.description)}</p>
        )}

        {isRejected && note.rejectionReason && (
          <p className="note-rejection-reason" role="note">
            <ShieldAlert size={12} aria-hidden="true" />
            <span>{note.rejectionReason}</span>
          </p>
        )}

        {/* High-yield quick-scan metadata pills */}
        <div className="note-specs-strip" style={{ marginTop: "10px", flexWrap: "wrap" }}>
          {note.pages && (
            <span className="spec-tag">
              <FileText size={11} style={{ display: "inline", marginRight: "3px" }} aria-hidden="true" />
              {note.pages} {td("Pages")}
            </span>
          )}
          {note.fileSizeLabel && (
            <span className="spec-tag">💾 {note.fileSizeLabel}</span>
          )}
          {note.rating && (
            <span className="spec-tag spec-tag-rating">
              <Star size={11} style={{ display: "inline", marginRight: "3px", fill: "#B8A08A", color: "#B8A08A" }} aria-hidden="true" />
              {note.rating} ({note.reviews || 12})
            </span>
          )}
          {note.course && (
            <span className="spec-tag">🎓 {note.course}</span>
          )}
        </div>
      </div>

      {/* Author and Contributor Info */}
      <div className="note-author-strip">
        <div className="author-info" style={{ marginBottom: 0 }}>
          <span className="author-initial" aria-hidden="true">
            {(note.seller || "S").charAt(0).toUpperCase()}
          </span>
          <div style={{ flex: 1 }}>
            <span className="author-name">
              {note.seller || "Student Peer"}{" "}
              {verificationStatus === VERIFICATION_STATUSES.VERIFIED && (
                <span className="verified-icon" title="Verified Resource">✓</span>
              )}
            </span>
            <span className="author-college">
              {note.sellerCollege || "Verified Campus Peer"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleShareClick}
            className="btn-card-preview"
            style={{ padding: "4px 8px", fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px" }}
            aria-label={`Share reference for ${note.title}`}
          >
            <Share2 size={12} aria-hidden="true" />
            <span>{copied ? td("Copied!") : td("Share")}</span>
          </button>
        </div>
      </div>

      {/* Faculty-Only Verification Moderation Strip */}
      {canVerify && onVerificationChange && (
        <div className="note-verify-bar" role="group" aria-label={`Verification controls for ${note.title}`}>
          <span className="verify-bar-label">Faculty Review:</span>
          <div className="verify-bar-actions">
            <button
              type="button"
              onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.VERIFIED)}
              disabled={verificationStatus === VERIFICATION_STATUSES.VERIFIED}
              className={`btn-verify-action verify ${verificationStatus === VERIFICATION_STATUSES.VERIFIED ? "active" : ""}`}
            >
              Verify
            </button>
            <button
              type="button"
              onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.PENDING)}
              disabled={verificationStatus === VERIFICATION_STATUSES.PENDING}
              className={`btn-verify-action pending ${verificationStatus === VERIFICATION_STATUSES.PENDING ? "active" : ""}`}
            >
              Pending
            </button>
            <button
              type="button"
              onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.REJECTED)}
              disabled={verificationStatus === VERIFICATION_STATUSES.REJECTED}
              className={`btn-verify-action reject ${verificationStatus === VERIFICATION_STATUSES.REJECTED ? "active" : ""}`}
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="note-card-bottom">
        <div className="card-btn-grid">
          <button
            type="button"
            onClick={() => onPreview(note)}
            className="btn-card-preview"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>{td("Preview Sample")}</span>
          </button>

          <button
            type="button"
            onClick={() => onDownload(note)}
            disabled={isRejected}
            className={`btn-card-action ${isDownloaded ? "owned" : ""} ${isRejected ? "disabled-rejected" : ""}`}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}
            title={isRejected ? "Rejected notes cannot be downloaded" : `Download ${note.fileName || note.title}`}
          >
            {isRejected ? (
              <span>{td("Rejected")}</span>
            ) : isDownloaded ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>{td("Download Again")}</span>
              </>
            ) : (
              <>
                <Download size={14} aria-hidden="true" />
                <span>{td("Download Notes")}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
