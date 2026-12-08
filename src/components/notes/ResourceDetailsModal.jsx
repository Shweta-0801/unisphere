import { useState, useEffect, useRef } from "react";
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  HardDrive,
  Heart,
  Lock,
  ShoppingBag,
  Star,
  Tag,
  User,
  X
} from "lucide-react";
import {
  formatUploadDate,
  hasUserReviewedNote,
  validateAndCreateReview
} from "../../utils/notesFileStore";

export default function ResourceDetailsModal({
  note,
  user,
  isPurchased,
  isDownloaded,
  isFavourite,
  isInLocker,
  onClose,
  onPreview,
  onPurchase,
  onDownload,
  onToggleFavourite,
  onToggleLocker,
  onAddReview
}) {
  const [selectedRating, setSelectedRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");
  const closeBtnRef = useRef(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  if (!note) return null;

  const isPaid = Number(note.price) > 0;
  const hasAccess = isPaid ? Boolean(isPurchased) : Boolean(isPurchased || isDownloaded);
  const alreadyReviewed = hasUserReviewedNote(note, user);
  const reviewsList = Array.isArray(note.reviewsList) ? note.reviewsList : [];

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    setReviewError("");
    setReviewSuccess("");

    const result = validateAndCreateReview({
      rating: selectedRating,
      comment: reviewComment,
      note,
      user,
      hasAccess
    });

    if (!result.isValid) {
      setReviewError(result.error);
      return;
    }

    onAddReview(note.id, result.review);
    setReviewComment("");
    setSelectedRating(5);
    setReviewSuccess("Thank you! Your verified review has been published.");
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="resource-details-title"
    >
      <div className="resource-details-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <FileText size={18} className="accent-icon" aria-hidden="true" />
            <div>
              <h3 id="resource-details-title">{note.title}</h3>
              <p className="modal-subtitle">
                {note.subject}
                {note.semester ? ` · ${note.semester}` : " · All Semesters"} · {note.category}
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close resource details modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="details-modal-body">
          {/* Top Overview Grid */}
          <div className="details-hero-grid">
            {note.coverImage && (
              <div className="details-cover-box">
                <img src={note.coverImage} alt={`${note.title} cover`} />
              </div>
            )}

            <div className="details-summary-col">
              <div className="details-badges-row">
                <span className={`price-tag-pill ${isPaid ? "paid" : "free"}`}>
                  {isPaid ? `₹${note.price}` : "Free · ₹0"}
                </span>
                <span className="tc-cat-badge">{note.category}</span>
                {note.semester && <span className="tc-sem-badge">{note.semester}</span>}
                <span className="rating-summary-pill">
                  <Star size={13} className="star-filled" aria-hidden="true" />
                  <strong>{note.reviews > 0 ? note.rating.toFixed(1) : "New"}</strong>
                  <span>({note.reviews} reviews)</span>
                </span>
              </div>

              <p className="details-description">{note.description}</p>

              <div className="details-metadata-grid">
                <div className="details-meta-item">
                  <Tag size={14} aria-hidden="true" />
                  <span>
                    <strong>Subject:</strong> {note.subject}
                  </span>
                </div>
                <div className="details-meta-item">
                  <User size={14} aria-hidden="true" />
                  <span>
                    <strong>Uploaded By:</strong> {note.uploadedBy || note.seller}
                  </span>
                </div>
                <div className="details-meta-item">
                  <Calendar size={14} aria-hidden="true" />
                  <span>
                    <strong>Upload Date:</strong> {formatUploadDate(note.uploadDate)}
                  </span>
                </div>
                <div className="details-meta-item">
                  <FileText size={14} aria-hidden="true" />
                  <span>
                    <strong>Format:</strong> {note.fileFormat || "PDF"}
                  </span>
                </div>
                <div className="details-meta-item">
                  <HardDrive size={14} aria-hidden="true" />
                  <span>
                    <strong>File Size:</strong> {note.fileSizeLabel || "2.10 MB"}
                  </span>
                </div>
              </div>

              {/* Action Buttons Bar */}
              <div className="details-actions-bar">
                <button
                  type="button"
                  className="btn-preview"
                  onClick={() => onPreview(note)}
                >
                  <Eye size={15} aria-hidden="true" />
                  <span>Preview</span>
                </button>

                {isPaid && !isPurchased ? (
                  <button
                    type="button"
                    className="btn-action-primary"
                    onClick={() => onPurchase(note)}
                  >
                    <ShoppingBag size={15} aria-hidden="true" />
                    <span>Purchase for ₹{note.price}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`btn-download ${isDownloaded ? "downloaded" : ""}`}
                    onClick={() => onDownload(note)}
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>{isDownloaded ? "Download Again" : isPaid ? "Download Purchased Note" : "Download Free Note"}</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`btn-fav-toggle ${isFavourite ? "active" : ""}`}
                  aria-pressed={Boolean(isFavourite)}
                  onClick={() => onToggleFavourite(note.id)}
                >
                  <Heart size={15} aria-hidden="true" />
                  <span>{isFavourite ? "Saved to Favourites" : "Save to Favourites"}</span>
                </button>

                {onToggleLocker && (
                  <button
                    type="button"
                    className={`btn-fav-toggle ${isInLocker ? "active" : ""}`}
                    aria-pressed={Boolean(isInLocker)}
                    onClick={() => onToggleLocker(note.id)}
                  >
                    <Bookmark size={15} aria-hidden="true" />
                    <span>{isInLocker ? "In Locker" : "Add to Locker"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Ratings & Reviews Section */}
          <div className="details-reviews-section">
            <div className="details-reviews-head">
              <div>
                <h4>Ratings & Verified Reviews</h4>
                <p>
                  {note.reviews > 0
                    ? `Average ${note.rating.toFixed(1)} / 5.0 from ${note.reviews} verified ${
                        note.reviews === 1 ? "review" : "reviews"
                      }`
                    : "No reviews yet. Be the first verified student to review!"}
                </p>
              </div>
              <div className="big-rating-badge">
                <Star size={18} className="star-filled" aria-hidden="true" />
                <span>{note.reviews > 0 ? note.rating.toFixed(1) : "—"}</span>
              </div>
            </div>

            {/* Review Submission Form or Gate Notice */}
            {alreadyReviewed ? (
              <div className="review-gate-banner review-gate-done">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>
                  You have already submitted a verified review for this resource. Duplicate reviews
                  are disabled.
                </span>
              </div>
            ) : !hasAccess ? (
              <div className="review-gate-banner">
                <Lock size={16} aria-hidden="true" />
                <span>
                  {isPaid
                    ? `Purchase this paid resource (₹${note.price}) to unlock downloads and submit a Verified Purchase review.`
                    : "Download or access this free resource first to unlock Verified Purchase reviewing."}
                </span>
              </div>
            ) : (
              <form className="review-submit-form" onSubmit={handleReviewSubmit} noValidate>
                <div className="review-stars-input-row">
                  <span className="review-input-label">Your Rating:</span>
                  <div className="star-selector-group" role="radiogroup" aria-label="Select star rating">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        role="radio"
                        aria-checked={selectedRating === starVal}
                        aria-label={`${starVal} ${starVal === 1 ? "Star" : "Stars"}`}
                        className={`star-pick-btn ${starVal <= selectedRating ? "active" : ""}`}
                        onClick={() => setSelectedRating(starVal)}
                      >
                        <Star size={18} />
                      </button>
                    ))}
                  </div>
                  <span className="selected-star-text">{selectedRating} / 5</span>
                </div>

                <div className="form-group">
                  <label htmlFor="resource-review-comment">Write Your Review *</label>
                  <textarea
                    id="resource-review-comment"
                    rows={2}
                    placeholder="Share how clear, accurate, and exam-relevant these notes were..."
                    value={reviewComment}
                    onChange={(e) => {
                      setReviewComment(e.target.value);
                      setReviewError("");
                    }}
                  />
                </div>

                {reviewError && <p className="field-error">{reviewError}</p>}
                {reviewSuccess && <p className="review-success-msg">{reviewSuccess}</p>}

                <div className="review-submit-actions">
                  <button type="submit" className="btn-action-primary">
                    Submit Verified Review
                  </button>
                </div>
              </form>
            )}

            {/* Existing Reviews List */}
            {reviewsList.length > 0 && (
              <div className="reviews-list-stack">
                {reviewsList.map((rev) => (
                  <article key={rev.id} className="review-item-card">
                    <div className="review-item-top">
                      <div className="review-author-info">
                        <strong>{rev.userName}</strong>
                        {rev.verifiedPurchase && (
                          <span className="verified-purchase-chip">
                            <CheckCircle2 size={11} aria-hidden="true" />
                            <span>Verified Purchase</span>
                          </span>
                        )}
                      </div>
                      <div className="review-item-stars" aria-label={`${rev.rating} out of 5 stars`}>
                        <span>{"★".repeat(rev.rating)}</span>
                        <span className="stars-dim">{"★".repeat(Math.max(0, 5 - rev.rating))}</span>
                        <span className="review-date-muted">{formatUploadDate(rev.createdAt)}</span>
                      </div>
                    </div>
                    <p className="review-item-comment">{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
