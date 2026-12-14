import { FolderSearch, RotateCcw, Upload } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import NoteCard from "./NoteCard";

export default function NotesList({
  notes,
  downloadedNoteIds,
  purchasedNoteIds,
  favouriteNoteIds,
  canVerify,
  hasActiveFilters,
  onPreview,
  onDownload,
  onPurchase,
  onOpenDetails,
  onToggleFavourite,
  onShare,
  onVerificationChange,
  onResetFilters,
  onUploadClick
}) {
  const { td } = useLanguage();
  if (notes.length === 0) {
    return (
      <div className="empty-results-box">
        <div
          style={{
            display: "inline-flex",
            padding: "16px",
            borderRadius: "50%",
            background: "var(--bg-card-alt, #FAF6F0)",
            border: "1px solid var(--border-color, #D6D0C8)",
            marginBottom: "12px",
            color: "var(--text-muted, #8D857D)"
          }}
        >
          <FolderSearch size={36} aria-hidden="true" />
        </div>
        <h3>
          {hasActiveFilters
            ? td("No Matching Resources Found")
            : td("No Student Marketplace Resources Yet")}
        </h3>
        <p
          style={{
            maxWidth: "460px",
            margin: "0 auto 16px",
            color: "var(--text-muted, #8D857D)",
            fontSize: "13.5px"
          }}
        >
          {hasActiveFilters
            ? td("Try clearing your search or adjusting subject, category, pricing, or rating filters.")
            : td("Be the first to share notes across any semester in Student Marketplace.")}
        </p>
        <div style={{ display: "inline-flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="btn-reset-filters"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{td("Reset All Filters")}</span>
            </button>
          )}
          {onUploadClick && (
            <button
              type="button"
              onClick={onUploadClick}
              className="btn-action-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <Upload size={14} aria-hidden="true" />
              <span>{td("Upload Notes")}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="notes-card-grid">
      {notes.map((note) => {
        const idStr = String(note.id);
        return (
          <NoteCard
            key={note.id}
            note={note}
            isDownloaded={downloadedNoteIds.has(note.id) || downloadedNoteIds.has(idStr)}
            isPurchased={Boolean(purchasedNoteIds?.has(idStr))}
            isFavourite={Boolean(favouriteNoteIds?.has(idStr))}
            canVerify={canVerify}
            onPreview={onPreview}
            onDownload={onDownload}
            onPurchase={onPurchase}
            onOpenDetails={onOpenDetails}
            onToggleFavourite={onToggleFavourite}
            onShare={onShare}
            onVerificationChange={onVerificationChange}
          />
        );
      })}
    </div>
  );
}
