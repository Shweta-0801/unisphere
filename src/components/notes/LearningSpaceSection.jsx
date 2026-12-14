import { useState, useMemo } from "react";
import {
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileUp,
  FolderHeart,
  Heart,
  Info,
  ShoppingBag,
  Trash2
} from "lucide-react";
import {
  formatUploadDate,
  getStudentAssignmentStatus,
  getStudentUserKey,
  getSubjectsForSemester
} from "../../utils/notesFileStore";

export default function LearningSpaceSection({
  user,
  selectedSemester,
  notes,
  downloadedNoteIds,
  purchasedNoteIds,
  purchaseOrders = [],
  favouriteNoteIds,
  facultyMaterials,
  facultyAssignments,
  downloadedFacultyIds,
  learningNotes,
  onAddLearningNote,
  onToggleLearningNote,
  onDeleteLearningNote,
  onPreviewItem,
  onOpenDetails,
  onDownloadMarketplaceNote,
  onDownloadFacultyItem,
  onToggleFavourite,
  onOpenTeacherResources,
  onBrowseMarketplace
}) {
  const subjectsInSemester = useMemo(
    () => getSubjectsForSemester(selectedSemester, notes),
    [selectedSemester, notes]
  );

  const [noteTitle, setNoteTitle] = useState("");
  const [noteSubject, setNoteSubject] = useState(subjectsInSemester[0]?.name || "DBMS");
  const [noteBody, setNoteBody] = useState("");
  const [noteError, setNoteError] = useState("");

  const currentUserKey = getStudentUserKey(user);
  const currentUserNameLower = (user?.name || "").toLowerCase();

  const myUploads = useMemo(
    () =>
      (notes || []).filter(
        (n) =>
          (n.uploaderKey && n.uploaderKey === currentUserKey) ||
          (currentUserNameLower && (n.uploadedBy || "").toLowerCase() === currentUserNameLower)
      ),
    [notes, currentUserKey, currentUserNameLower]
  );

  const succeededOrderNoteIds = useMemo(
    () =>
      new Set(
        (purchaseOrders || [])
          .filter((o) => o.status === "success")
          .map((o) => String(o.noteId))
      ),
    [purchaseOrders]
  );

  const myPurchasesAndAccessed = useMemo(() => {
    return (notes || []).filter((n) => {
      const idStr = String(n.id);
      return (
        purchasedNoteIds?.has(idStr) ||
        succeededOrderNoteIds.has(idStr) ||
        downloadedNoteIds?.has(idStr) ||
        downloadedNoteIds?.has(n.id)
      );
    });
  }, [notes, purchasedNoteIds, succeededOrderNoteIds, downloadedNoteIds]);

  const myFavourites = useMemo(
    () => (notes || []).filter((n) => favouriteNoteIds?.has(String(n.id))),
    [notes, favouriteNoteIds]
  );

  const savedFacultyMaterials = useMemo(
    () => (facultyMaterials || []).filter((m) => downloadedFacultyIds?.has(String(m.id))),
    [facultyMaterials, downloadedFacultyIds]
  );

  const semesterAssignments = useMemo(
    () =>
      (facultyAssignments || [])
        .filter((a) => a.semester === selectedSemester)
        .map((a) => ({ assignment: a, tracking: getStudentAssignmentStatus(a, user) })),
    [facultyAssignments, selectedSemester, user]
  );

  const semesterLearningNotes = useMemo(
    () => (learningNotes || []).filter((n) => n.semester === selectedSemester),
    [learningNotes, selectedSemester]
  );

  const handleSavePersonalNote = (e) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) {
      setNoteError("Please enter both a topic title and revision note.");
      return;
    }
    onAddLearningNote({
      semester: selectedSemester,
      subject: noteSubject || subjectsInSemester[0]?.name || "General",
      title: noteTitle.trim(),
      content: noteBody.trim()
    });
    setNoteTitle("");
    setNoteBody("");
    setNoteError("");
  };

  return (
    <div className="learning-space-root">
      {/* 1. MY UPLOADS */}
      <section className="module-section-box ls-panel">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">Marketplace Contributions</span>
            <h2 className="sub-heading">
              <FileUp size={18} style={{ display: "inline", marginRight: "6px" }} aria-hidden="true" />
              My Uploads ({myUploads.length})
            </h2>
          </div>
          <button type="button" onClick={onBrowseMarketplace} className="btn-tc-secondary">
            <span>Browse Marketplace</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>

        {myUploads.length === 0 ? (
          <div className="empty-results-box">
            <h3>No Marketplace Uploads Yet</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
              Upload notes in Student Marketplace to track downloads, pricing, and student reviews here.
            </p>
          </div>
        ) : (
          <div className="notes-card-grid">
            {myUploads.map((note) => (
              <article key={note.id} className="note-item-card">
                <div className="note-card-banner">
                  <div className="card-top-tags">
                    <span className="subj-tag">{note.subject}</span>
                    <span className={`price-tag-pill ${Number(note.price) > 0 ? "paid" : "free"}`}>
                      {Number(note.price) > 0 ? `₹${note.price}` : "Free"}
                    </span>
                  </div>
                  <h3 className="note-title">{note.title}</h3>
                  <p className="note-description">
                    {note.category} · ★ {note.reviews > 0 ? `${note.rating.toFixed(1)} (${note.reviews})` : "New"} ·{" "}
                    {formatUploadDate(note.uploadDate)}
                  </p>
                </div>
                <div className="note-card-bottom">
                  <div className="card-btn-grid">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(note)}
                      className="btn-card-preview"
                    >
                      <Info size={13} aria-hidden="true" /> Details & Reviews
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadMarketplaceNote(note)}
                      className="btn-card-action owned"
                    >
                      <Download size={13} aria-hidden="true" /> Download
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 2. MY PURCHASES & ACCESSED RESOURCES */}
      <section className="module-section-box ls-panel">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">Unlocked Study Library</span>
            <h2 className="sub-heading">
              <ShoppingBag size={18} style={{ display: "inline", marginRight: "6px" }} aria-hidden="true" />
              My Purchases &amp; Accessed Notes ({myPurchasesAndAccessed.length + savedFacultyMaterials.length})
            </h2>
          </div>
        </div>

        {myPurchasesAndAccessed.length === 0 && savedFacultyMaterials.length === 0 ? (
          <div className="empty-results-box">
            <h3>No Purchased or Accessed Notes Yet</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
              Purchase paid notes or download free/faculty resources to access them offline anytime.
            </p>
          </div>
        ) : (
          <div className="notes-card-grid">
            {myPurchasesAndAccessed.map((note) => (
              <article key={note.id} className="note-item-card">
                <div className="note-card-banner">
                  <div className="card-top-tags">
                    <span className="subj-tag">{note.subject}</span>
                    <span className="spec-tag">
                      {Number(note.price) > 0 ? `Purchased · ₹${note.price}` : "Free Accessed"}
                    </span>
                  </div>
                  <h3 className="note-title">{note.title}</h3>
                  <p className="note-description">
                    By {note.uploadedBy || note.seller} · {formatUploadDate(note.uploadDate)}
                  </p>
                </div>
                <div className="note-card-bottom">
                  <div className="card-btn-grid">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(note)}
                      className="btn-card-preview"
                    >
                      Details &amp; Review
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadMarketplaceNote(note)}
                      className="btn-card-action owned"
                    >
                      <Download size={14} aria-hidden="true" /> Download
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {savedFacultyMaterials.map((mat) => (
              <article key={mat.id} className="note-item-card tc-faculty-card">
                <div className="note-card-banner">
                  <div className="card-top-tags">
                    <span className="faculty-origin-badge">Teacher Resource</span>
                    <span className="spec-tag">
                      {mat.semester} · {mat.subject}
                    </span>
                  </div>
                  <h3 className="note-title">{mat.title}</h3>
                  <p className="note-description">{mat.description}</p>
                </div>
                <div className="note-card-bottom">
                  <div className="card-btn-grid">
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewItem({
                          ...mat,
                          seller: mat.facultyName,
                          uploadedBy: mat.facultyName,
                          verificationStatus: "Verified",
                          pages: mat.pages || 10
                        })
                      }
                      className="btn-card-preview"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadFacultyItem(mat, "Teacher Resource")}
                      className="btn-card-action owned"
                    >
                      <Download size={14} aria-hidden="true" /> Download
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 3. FRONTEND PAYMENT DEMONSTRATIONS */}
      <section className="module-section-box ls-panel">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">Frontend-only records</span>
            <h2 className="sub-heading">Payment History ({purchaseOrders.length})</h2>
          </div>
        </div>

        {purchaseOrders.length === 0 ? (
          <p className="ls-empty-note">No payment demonstration attempts have been recorded.</p>
        ) : (
          <div className="payment-history-list">
            {purchaseOrders.map((order) => {
              const matchedNote = (notes || []).find(
                (n) => String(n.id) === String(order.noteId)
              );
              return (
                <article key={order.id} className="payment-history-item">
                  <div>
                    <strong>{order.noteTitle}</strong>
                    <p>{order.seller} · ₹{order.amount} · {order.currency || "INR"}</p>
                    <p>Reference: {order.paymentId || order.id}</p>
                    {order.status === "success" && matchedNote && (
                      <div style={{ display: "inline-flex", gap: "8px", marginTop: "6px" }}>
                        <button
                          type="button"
                          onClick={() => onPreviewItem?.(matchedNote)}
                          className="btn-card-preview"
                          style={{ padding: "4px 10px", fontSize: "12px" }}
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadMarketplaceNote?.(matchedNote)}
                          className="btn-card-action owned"
                          style={{ padding: "4px 10px", fontSize: "12px" }}
                        >
                          <Download size={12} aria-hidden="true" /> Download
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="payment-history-status">
                    <span className="payment-history-demo">DEMO / UNVERIFIED</span>
                    <strong>{String(order.status || "pending").replaceAll("_", " ")}</strong>
                    <span>{formatUploadDate(order.completedAt || order.createdAt)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. MY FAVOURITES */}
      <section className="module-section-box ls-panel">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">Bookmarked Resources</span>
            <h2 className="sub-heading">
              <FolderHeart size={18} style={{ display: "inline", marginRight: "6px" }} aria-hidden="true" />
              My Favourites ({myFavourites.length})
            </h2>
          </div>
        </div>

        {myFavourites.length === 0 ? (
          <div className="empty-results-box">
            <h3>No Favourites Saved Yet</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
              Click the heart icon on any Marketplace note to save it here for quick revision.
            </p>
          </div>
        ) : (
          <div className="notes-card-grid">
            {myFavourites.map((note) => (
              <article key={note.id} className="note-item-card">
                <div className="note-card-banner">
                  <div className="card-top-tags">
                    <span className="subj-tag">{note.subject}</span>
                    <button
                      type="button"
                      className="btn-card-fav active"
                      aria-label={`Remove ${note.title} from favourites`}
                      onClick={() => onToggleFavourite(note.id)}
                    >
                      <Heart size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <h3 className="note-title">{note.title}</h3>
                  <p className="note-description">
                    {note.category} · {Number(note.price) > 0 ? `₹${note.price}` : "Free"}
                  </p>
                </div>
                <div className="note-card-bottom">
                  <div className="card-btn-grid">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(note)}
                      className="btn-card-preview"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewItem(note)}
                      className="btn-card-action"
                    >
                      Preview Sample
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 4. ASSIGNMENT DEADLINES */}
      <section className="module-section-box ls-panel">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">{selectedSemester} Deadlines</span>
            <h2 className="sub-heading">
              <ClipboardList size={18} style={{ display: "inline", marginRight: "6px" }} aria-hidden="true" />
              My Assignment Deadlines ({semesterAssignments.length})
            </h2>
          </div>
        </div>

        {semesterAssignments.length === 0 ? (
          <div className="empty-results-box">
            <h3>No Assignments Posted for {selectedSemester}</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
              Faculty assignments for your semester will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="ls-deadlines-grid">
            {semesterAssignments.map(({ assignment, tracking }) => (
              <div
                key={assignment.id}
                className={`ls-deadline-row ${tracking.isUpcoming ? "card-deadline-approaching" : ""} ${
                  tracking.status === "Overdue" ? "card-deadline-overdue" : ""
                }`}
              >
                <div>
                  <span className="subj-tag">{assignment.subject}</span>
                  <h3 className="ls-deadline-title">{assignment.title}</h3>
                  <p className="ls-deadline-meta">
                    <Clock size={12} aria-hidden="true" /> Due:{" "}
                    <strong>{assignment.dueDate}</strong> · Assigned by {assignment.facultyName}
                  </p>
                </div>
                <div className="ls-deadline-right">
                  <span
                    className={`tc-asg-status-pill ${
                      tracking.status === "Submitted"
                        ? "asg-status-submitted"
                        : tracking.status === "Overdue"
                        ? "asg-status-overdue"
                        : tracking.isUpcoming
                        ? "asg-status-upcoming"
                        : "asg-status-pending"
                    }`}
                  >
                    {tracking.status === "Submitted"
                      ? "Submitted"
                      : tracking.status === "Overdue"
                      ? "Overdue"
                      : tracking.isUpcoming
                      ? `Due in ${tracking.daysUntilDue}d`
                      : "Pending"}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenTeacherResources}
                    className="btn-back-subjects"
                  >
                    <span>Open Teacher Resources</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. PERSONAL STUDY REMINDERS */}
      <section className="module-section-box ls-panel">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">Personal Workspace · {selectedSemester}</span>
            <h2 className="sub-heading">
              <BookmarkPlus size={18} style={{ display: "inline", marginRight: "6px" }} aria-hidden="true" />
              Personal Study Reminders ({semesterLearningNotes.length})
            </h2>
          </div>
        </div>

        <form onSubmit={handleSavePersonalNote} noValidate className="ls-personal-form">
          {noteError && <div className="notes-error-banner">{noteError}</div>}
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="ls-note-title">Revision Topic *</label>
              <input
                id="ls-note-title"
                type="text"
                value={noteTitle}
                onChange={(e) => {
                  setNoteTitle(e.target.value);
                  if (noteError) setNoteError("");
                }}
                placeholder="e.g. Revise 2PL vs Strict 2PL"
                className="input-text"
              />
            </div>
            <div className="form-field">
              <label htmlFor="ls-note-subject">Subject ({selectedSemester})</label>
              <select
                id="ls-note-subject"
                value={noteSubject}
                onChange={(e) => setNoteSubject(e.target.value)}
                className="input-text"
              >
                {subjectsInSemester.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="ls-note-body">Quick Study Summary *</label>
            <textarea
              id="ls-note-body"
              rows="2"
              value={noteBody}
              onChange={(e) => {
                setNoteBody(e.target.value);
                if (noteError) setNoteError("");
              }}
              placeholder="Write key formulas, exam pointers, or pending doubts..."
              className="input-text"
            />
          </div>
          <div>
            <button type="submit" className="btn-action-primary">
              Save Study Reminder
            </button>
          </div>
        </form>

        {semesterLearningNotes.length > 0 && (
          <div className="ls-notes-grid">
            {semesterLearningNotes.map((item) => (
              <article key={item.id} className={`ls-personal-card ${item.done ? "is-done" : ""}`}>
                <div className="ls-personal-head">
                  <span className="subj-tag">{item.subject}</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => onToggleLearningNote(item.id)}
                      className="btn-card-preview"
                      style={{
                        padding: "3px 8px",
                        fontSize: "11px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px"
                      }}
                    >
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>{item.done ? "Completed" : "Mark Done"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLearningNote(item.id)}
                      className="btn-card-preview"
                      aria-label={`Delete reminder ${item.title}`}
                      style={{ padding: "3px 7px" }}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <h3 className="ls-personal-title">{item.title}</h3>
                <p className="ls-personal-body">{item.content}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
