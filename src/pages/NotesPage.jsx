import { useState, useMemo, useEffect, useRef } from "react";
import AppLayout from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { INITIAL_NOTES, SUBJECTS_LIST } from "../components/notes/notesData";
import SubjectGrid from "../components/notes/SubjectGrid";
import NotesList from "../components/notes/NotesList";
import UploadNoteForm from "../components/notes/UploadNoteForm";
import NotePreviewModal from "../components/notes/NotePreviewModal";
import {
  VERIFICATION_STATUSES,
  buildPreviewPagesForUpload,
  buildSeededNoteBlob,
  canUserVerifyNotes,
  formatFileSize,
  getFileExtension,
  getNoteFileBlob,
  loadLockerNoteIds,
  loadStoredNotes,
  saveLockerNoteIds,
  saveNoteFileBlob,
  saveStoredNotes,
  triggerBlobDownload
} from "../utils/notesFileStore";
import "../components/notes/Notes.css";

export default function NotesPage() {
  const { user } = useAuth();
  const { t, td } = useLanguage();
  const uploadTriggerRef = useRef(null);

  const currentUserName = user?.name || "Student";
  const currentUserInitials = user?.initials || currentUserName.slice(0, 2).toUpperCase();
  const canVerify = canUserVerifyNotes(user);

  const [notes, setNotes] = useState(() => loadStoredNotes(INITIAL_NOTES));
  const [downloadedNoteIds, setDownloadedNoteIds] = useState(() => loadLockerNoteIds([1]));
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All Subjects");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("popular");

  const [previewNoteId, setPreviewNoteId] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const previewNote = useMemo(
    () => notes.find((n) => n.id === previewNoteId) || null,
    [notes, previewNoteId]
  );

  useEffect(() => {
    saveStoredNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveLockerNoteIds(downloadedNoteIds);
  }, [downloadedNoteIds]);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 3500);
  };

  const filteredNotes = useMemo(() => {
    return notes
      .filter((note) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !query ||
          note.title.toLowerCase().includes(query) ||
          note.subject.toLowerCase().includes(query) ||
          (note.topic && note.topic.toLowerCase().includes(query)) ||
          (note.seller && note.seller.toLowerCase().includes(query)) ||
          (note.fileName && note.fileName.toLowerCase().includes(query)) ||
          (note.description && note.description.toLowerCase().includes(query));

        const matchesSubject =
          selectedSubject === "All Subjects" || note.subject === selectedSubject;

        const status = note.verificationStatus || VERIFICATION_STATUSES.VERIFIED;
        const matchesStatus =
          statusFilter === "all"
            ? true
            : statusFilter === "locker"
            ? downloadedNoteIds.has(note.id)
            : status === statusFilter;

        return matchesSearch && matchesSubject && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === "popular") return (b.reviews || 0) - (a.reviews || 0);
        if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
        if (sortBy === "pages") return (b.pages || 0) - (a.pages || 0);
        if (sortBy === "newest") return (b.createdAt || b.id || 0) - (a.createdAt || a.id || 0);
        return 0;
      });
  }, [notes, searchQuery, selectedSubject, statusFilter, sortBy, downloadedNoteIds]);

  const handleDownload = async (note) => {
    if (note.verificationStatus === VERIFICATION_STATUSES.REJECTED) {
      triggerToast("⚠️ Rejected notes cannot be downloaded.");
      return;
    }

    try {
      if (note.fileKey) {
        const storedFile = await getNoteFileBlob(note.fileKey);
        if (!storedFile || !storedFile.blob) {
          triggerToast("⚠️ Uploaded file binary was not found in browser storage.");
          return;
        }
        triggerBlobDownload(storedFile.blob, storedFile.fileName || note.fileName || `${note.title}.pdf`);
      } else {
        const packBlob = buildSeededNoteBlob(note);
        const safeName = note.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        triggerBlobDownload(packBlob, `${safeName || "unisphere-notes"}.txt`);
      }

      setDownloadedNoteIds((prev) => {
        const next = new Set(prev);
        next.add(note.id);
        return next;
      });
      triggerToast(`📥 "${note.fileName || note.title}" downloaded and saved to your locker.`);
    } catch (err) {
      triggerToast(`⚠️ Download failed: ${err?.message || "Unable to read file."}`);
    }
  };

  const handleShareNote = (note) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(
        `UniSphere Resource: ${note.title} (${note.subject}) - Contributed by ${note.seller}`
      );
    }
    triggerToast(`📋 Reference citation for "${note.title}" copied!`);
  };

  const handleUploadSubmit = async (formData) => {
    const noteId = Date.now();
    const fileKey = `note-${noteId}`;
    const file = formData.file;

    await saveNoteFileBlob(fileKey, file);
    const previewPages = await buildPreviewPagesForUpload(file, {
      title: formData.title,
      subject: formData.subject,
      topic: formData.topic,
      pages: Number(formData.pages) || 1,
      seller: formData.sellerName || currentUserName,
      sellerCollege: formData.sellerCollege || user?.department || "Campus Verified"
    });

    const newNote = {
      id: noteId,
      createdAt: noteId,
      title: formData.title,
      subject: formData.subject,
      topic: formData.topic || "Core Semester Revision",
      description:
        formData.description ||
        `Uploaded study document (${file.name}) contributed by ${formData.sellerName || currentUserName}.`,
      seller: formData.sellerName || currentUserName,
      sellerCollege: formData.sellerCollege || user?.department || "Campus Verified",
      uploadedById: user?.rollNo || user?.email || currentUserName,
      uploadedByRole: user?.role || "Student",
      price: 0,
      rating: 5.0,
      reviews: 1,
      semester: formData.semester || "4th Sem",
      course: "B.Tech / B.E.",
      pages: Number(formData.pages) || 15,
      badge: "Community Upload",
      color: "#3B302A",
      verificationStatus: VERIFICATION_STATUSES.PENDING,
      verified: false,
      fileKey,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileExtension: getFileExtension(file.name),
      fileSize: file.size,
      fileSizeLabel: formatFileSize(file.size),
      previewPages
    };

    setNotes((prev) => [newNote, ...prev]);
    setShowUploadModal(false);
    uploadTriggerRef.current?.focus();
    triggerToast(`🎉 "${newNote.title}" uploaded! Status: Pending verification.`);
    return { success: true };
  };

  const handleVerificationChange = (noteId, nextStatus) => {
    if (!canVerify) {
      triggerToast("🔒 Unauthorized: Only Faculty members can change verification status.");
      return { success: false };
    }

    if (
      nextStatus !== VERIFICATION_STATUSES.VERIFIED &&
      nextStatus !== VERIFICATION_STATUSES.PENDING &&
      nextStatus !== VERIFICATION_STATUSES.REJECTED
    ) {
      return { success: false };
    }

    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        return {
          ...n,
          verificationStatus: nextStatus,
          verified: nextStatus === VERIFICATION_STATUSES.VERIFIED,
          reviewedBy: currentUserName,
          rejectionReason:
            nextStatus === VERIFICATION_STATUSES.REJECTED
              ? `Flagged during faculty review by ${currentUserName}`
              : undefined
        };
      })
    );

    triggerToast(`🛡️ Note status updated to "${nextStatus}" by ${currentUserName}.`);
    return { success: true };
  };

  const verifiedCount = notes.filter(
    (n) => (n.verificationStatus || VERIFICATION_STATUSES.VERIFIED) === VERIFICATION_STATUSES.VERIFIED
  ).length;
  const pendingCount = notes.filter(
    (n) => n.verificationStatus === VERIFICATION_STATUSES.PENDING
  ).length;

  return (
    <AppLayout activePath="/notes">
      <div className="portal-module-wrapper">
        {toastMessage && (
          <div className="module-toast" role="status" aria-live="polite">
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="toast-close"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        {/* Top Header Bar */}
        <header className="notes-top-bar">
          <div className="notes-top-left">
            <div className="notes-top-icon" aria-hidden="true">
              <span>📚</span>
            </div>
            <div>
              <h1 className="notes-top-title">{t("notesMarket.title", "Notes Marketplace")}</h1>
              <p className="notes-top-subtitle">
                {t("notesMarket.subtitle", "Peer-Verified Semester Resources & Lecture Notes")}
              </p>
            </div>
          </div>

          <div className="notes-top-right">
            <button
              ref={uploadTriggerRef}
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="btn-action-primary"
              style={{ padding: "8px 16px", fontSize: "13px" }}
            >
              <span className="btn-icon" aria-hidden="true">📤</span>
              <span>{t("notesMarket.uploadBtn", "Upload Notes")}</span>
            </button>
            <div className="notes-top-user">
              <div className="notes-top-avatar" aria-hidden="true">{currentUserInitials}</div>
              <span>
                {currentUserName} {canVerify ? "• Faculty" : ""}
              </span>
            </div>
          </div>
        </header>

        {/* Module Header Banner */}
        <section className="module-header-banner">
          <div className="module-header-content">
            <div className="module-title-row">
              <div className="module-badge-tag">
                <span>📚 {td("Academic Resource Module")}</span>
              </div>
              <h2 className="module-main-title">{t("notesMarket.title", "Notes Marketplace")}</h2>
              <p className="module-description">
                {td("Explore verified topper notes, upload your own study documents, preview sample chapters, or download files directly to your student locker.")}
              </p>
            </div>

            <div className="module-header-actions">
              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="btn-action-primary"
              >
                <span className="btn-icon" aria-hidden="true">📤</span>
                <span>{t("notesMarket.uploadBtn", "Upload Notes")}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Quick Engagement Summary Strip */}
        <div className="notes-summary-strip">
          <div className="notes-summary-pill">
            <span aria-hidden="true">✅</span>
            <span><strong>{verifiedCount}</strong> {t("notesMarket.verifiedPacks", "Verified Note Packs")}</span>
          </div>
          <div className="notes-summary-pill">
            <span aria-hidden="true">⏳</span>
            <span><strong>{pendingCount}</strong> {td("Pending Faculty Review")}</span>
          </div>
          <div className="notes-summary-pill">
            <span aria-hidden="true">📂</span>
            <span><strong>{downloadedNoteIds.size}</strong> {t("notesMarket.savedLocker", "Notes Saved in Locker")}</span>
          </div>
        </div>

        {/* Module Body Content */}
        <div className="module-body-container">
          <section className="module-section-box">
            <div className="section-head-bar">
              <div>
                <span className="sub-badge">{td("Marketplace & Study Notes")}</span>
                <h2 className="sub-heading">{t("notesMarket.browseTitle", "Browse Course Materials")} ({filteredNotes.length})</h2>
              </div>

              <div className="search-and-filter-bar">
                <div className="module-search-box">
                  <span className="search-icon" aria-hidden="true">🔍</span>
                  <input
                    type="text"
                    aria-label="Search course notes"
                    placeholder={t("notesMarket.searchPlaceholder", "Search by subject, title, author, or filename...")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="module-search-input"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="clear-btn"
                      aria-label="Clear search query"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="filter-controls-group">
                  <select
                    aria-label="Filter by verification status or locker"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="module-select"
                  >
                    <option value="all">All Statuses</option>
                    <option value={VERIFICATION_STATUSES.VERIFIED}>Verified Only</option>
                    <option value={VERIFICATION_STATUSES.PENDING}>Pending Review</option>
                    <option value={VERIFICATION_STATUSES.REJECTED}>Rejected</option>
                    <option value="locker">My Locker ({downloadedNoteIds.size})</option>
                  </select>

                  <select
                    aria-label="Sort notes"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="module-select"
                  >
                    <option value="popular">{t("notesMarket.sortByPopular", "Most Popular")}</option>
                    <option value="newest">Newest Uploads</option>
                    <option value="rating">{t("notesMarket.sortByRating", "Highest Rated")}</option>
                    <option value="pages">{t("notesMarket.sortByPages", "Most Comprehensive")}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Subject Filter Chips */}
            <SubjectGrid
              subjects={SUBJECTS_LIST}
              selectedSubject={selectedSubject}
              onSelectSubject={setSelectedSubject}
            />

            {/* Notes List with Engaging Cards */}
            <NotesList
              notes={filteredNotes}
              downloadedNoteIds={downloadedNoteIds}
              canVerify={canVerify}
              onPreview={(n) => setPreviewNoteId(n.id)}
              onDownload={handleDownload}
              onShare={handleShareNote}
              onVerificationChange={handleVerificationChange}
              onResetFilters={() => {
                setSearchQuery("");
                setSelectedSubject("All Subjects");
                setStatusFilter("all");
                setSortBy("popular");
              }}
            />
          </section>
        </div>

        {/* Note Preview Modal */}
        {previewNote && (
          <NotePreviewModal
            note={previewNote}
            isDownloaded={downloadedNoteIds.has(previewNote.id)}
            canVerify={canVerify}
            onClose={() => setPreviewNoteId(null)}
            onDownload={handleDownload}
            onVerificationChange={handleVerificationChange}
          />
        )}

        {/* Upload Note Modal */}
        {showUploadModal && (
          <UploadNoteForm
            subjects={SUBJECTS_LIST}
            onClose={() => {
              setShowUploadModal(false);
              uploadTriggerRef.current?.focus();
            }}
            onSubmit={handleUploadSubmit}
          />
        )}

        {/* Module Footer Status Strip */}
        <div className="module-footer-status-bar">
          <div className="footer-status-left">
            <span>📚 <strong>UniSphere Academic Module</strong> · Notes Marketplace</span>
          </div>
          <div className="footer-status-right">
            <button
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="footer-status-link"
            >
              📤 Upload Notes
            </button>
            <span>·</span>
            <span>🔒 {canVerify ? "Faculty Verification Mode Active" : "Peer & Faculty Reviewed"}</span>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
