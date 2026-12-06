import { FolderSearch, RotateCcw } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import NoteCard from "./NoteCard";

export default function NotesList({
  notes,
  downloadedNoteIds,
  canVerify,
  onPreview,
  onDownload,
  onShare,
  onVerificationChange,
  onResetFilters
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
        <h3>{td("No Semester Notes Found")}</h3>
        <p style={{ maxWidth: "440px", margin: "0 auto 16px", color: "var(--text-muted, #8D857D)", fontSize: "13.5px" }}>
          {td("No course notes matched your selected subject, verification status, or search keyword. Try resetting filters.")}
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="btn-reset-filters"
          style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>{td("Reset All Filters")}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="notes-card-grid">
      {notes.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          isDownloaded={downloadedNoteIds.has(note.id)}
          canVerify={canVerify}
          onPreview={onPreview}
          onDownload={onDownload}
          onShare={onShare}
          onVerificationChange={onVerificationChange}
        />
      ))}
    </div>
  );
}
