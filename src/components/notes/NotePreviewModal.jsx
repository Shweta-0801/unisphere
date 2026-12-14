import { useState, useEffect, useRef } from "react";
import { VERIFICATION_STATUSES } from "../../utils/notesFileStore";

export default function NotePreviewModal({
  note,
  isDownloaded,
  isPurchased,
  canVerify,
  onClose,
  onDownload,
  onPurchase,
  onVerificationChange
}) {
  const closeBtnRef = useRef(null);
  const previewPages = note.previewPages || [];
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [zoom, setZoom] = useState(100);

  const verificationStatus = note.verificationStatus || VERIFICATION_STATUSES.VERIFIED;
  const isRejected = verificationStatus === VERIFICATION_STATUSES.REJECTED;
  const isPaid = Number(note.price) > 0;
  const needsPurchase = isPaid && !isPurchased && typeof onPurchase === "function";

  useEffect(() => {
    closeBtnRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const selectedPage = previewPages[selectedIndex] || {
    pageNumber: 1,
    docPage: 1,
    label: "Page 1",
    title: `${note.subject} — Preview`,
    content: "Preview content is not available for this resource yet.",
    highlight: "Use Download to view the full attached file."
  };

  const decreaseZoom = () => setZoom((value) => Math.max(80, value - 10));
  const increaseZoom = () => setZoom((value) => Math.min(140, value + 10));

  return (
    <div className="module-modal-overlay" onClick={onClose} role="presentation">
      <div
        className="module-modal-box modal-reader"
        role="dialog"
        aria-modal="true"
        aria-labelledby="note-preview-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-top">
          <div className="modal-title-wrap">
            <span className="modal-icon" aria-hidden="true">
              📖
            </span>
            <div>
              <span className="badge-pill">
                {note.semester || "All Semesters"} · {note.subject} · {verificationStatus}
              </span>
              <h3 id="note-preview-modal-title">{note.title}</h3>
              <p className="reader-author-info">
                By {note.uploadedBy || note.seller}
                {note.pages ? ` · ${note.pages} pages` : ""}
                {note.fileName ? ` · 📎 ${note.fileName}` : ""}
              </p>
            </div>
          </div>

          <div className="reader-header-actions">
            <div className="zoom-bar" aria-label="Preview zoom controls">
              <button
                onClick={decreaseZoom}
                className="btn-zoom-step"
                type="button"
                aria-label="Zoom out"
              >
                −
              </button>
              <span className="zoom-value">{zoom}%</span>
              <button
                onClick={increaseZoom}
                className="btn-zoom-step"
                type="button"
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
            <button
              ref={closeBtnRef}
              onClick={onClose}
              className="modal-close"
              type="button"
              aria-label="Close preview modal"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="reader-split-body">
          <aside className="reader-sidebar" aria-label="Preview pages">
            <span className="sidebar-title">Sample Preview ({previewPages.length} Pages)</span>
            <div className="sidebar-page-list">
              {previewPages.map((page, index) => (
                <button
                  key={`${page.docPage || page.pageNumber}-${index}`}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  className={`sidebar-page-pill ${selectedIndex === index ? "active" : ""}`}
                  aria-current={selectedIndex === index ? "page" : undefined}
                >
                  <span className="pg-num">
                    {page.label || `Page ${page.docPage || page.pageNumber}`}
                  </span>
                  <span className="pg-topic">{page.title}</span>
                </button>
              ))}
            </div>
            <p className="reader-sidebar-note">
              {note.fileName
                ? `Attached document: ${note.fileName}${note.fileSizeLabel ? ` (${note.fileSizeLabel})` : ""}.`
                : "Preview includes sample pages. Click Download to save the complete study pack."}
            </p>
          </aside>

          <main className="reader-main-paper-view">
            <article className={`reader-paper zoom-${zoom}`}>
              <div className="paper-head-watermark">
                <span>UNISPHERE · ACADEMIC RESOURCE PREVIEW</span>
                <span>
                  {selectedPage.label || `PAGE ${selectedPage.docPage || selectedPage.pageNumber}`}
                </span>
              </div>
              <h2 className="paper-title">{selectedPage.title}</h2>

              {selectedPage.isImage && selectedPage.imageDataUrl && (
                <div className="reader-image-frame">
                  <img
                    src={selectedPage.imageDataUrl}
                    alt={selectedPage.title}
                    className="reader-image-preview"
                  />
                </div>
              )}

              <div className="paper-body-text">{selectedPage.content}</div>
              {selectedPage.highlight && (
                <div className="paper-exam-tip">
                  <strong>💡 Note:</strong> {selectedPage.highlight}
                </div>
              )}
            </article>
          </main>
        </div>

        <div className="reader-footer-row">
          <span className="reader-footer-note">
            {isRejected
              ? "⚠️ This note was rejected during faculty review and cannot be downloaded."
              : needsPurchase
              ? `Paid note (₹${note.price}) — Purchase to download the complete file and leave a verified review.`
              : isDownloaded
              ? "✓ Saved in your accessed resources. You can re-download anytime."
              : `Previewing sample pages (${previewPages.length} pages available).`}
          </span>

          <div className="reader-footer-btns">
            {canVerify && onVerificationChange && (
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
                  onClick={() => onVerificationChange(note.id, VERIFICATION_STATUSES.REJECTED)}
                  disabled={verificationStatus === VERIFICATION_STATUSES.REJECTED}
                  className={`btn-verify-action reject ${
                    verificationStatus === VERIFICATION_STATUSES.REJECTED ? "active" : ""
                  }`}
                >
                  Reject
                </button>
              </div>
            )}

            {needsPurchase && !isRejected ? (
              <button
                type="button"
                onClick={() => onPurchase(note)}
                className="btn-buy-from-preview"
              >
                Purchase for ₹{note.price}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDownload(note)}
                disabled={isRejected}
                className={`btn-buy-from-preview ${isRejected ? "disabled-rejected" : ""}`}
              >
                {isRejected
                  ? "Unavailable (Rejected)"
                  : isDownloaded
                  ? "✓ Download Again"
                  : "Download Notes"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
