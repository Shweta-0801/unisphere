import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  ALLOWED_NOTE_EXTENSIONS,
  MAX_NOTE_FILE_BYTES,
  formatFileSize,
  validateNoteFile,
  validateNoteUpload
} from "../../utils/notesFileStore";

export default function UploadNoteForm({ subjects, onClose, onSubmit }) {
  const { user } = useAuth();
  const titleInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const contributorName = user?.name || "Student";
  const contributorDept = user?.department || "Campus Verified";
  const defaultSemester = user?.semester?.includes("Sem") ? user.semester : "4th Sem";

  const [formData, setFormData] = useState({
    title: "",
    subject: "DBMS",
    topic: "",
    description: "",
    semester: defaultSemester,
    pages: "15"
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    titleInputRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    if (!file) {
      setFieldErrors((prev) => ({ ...prev, file: "Please attach a note file to upload." }));
      return;
    }
    const check = validateNoteFile(file);
    setFieldErrors((prev) => ({ ...prev, file: check.valid ? "" : check.error }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validation = validateNoteUpload({
      title: formData.title,
      subject: formData.subject,
      pages: formData.pages,
      file: selectedFile
    });

    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onSubmit({
        ...formData,
        title: formData.title.trim(),
        topic: formData.topic.trim(),
        description: formData.description.trim(),
        pages: Number(formData.pages),
        sellerName: contributorName,
        sellerCollege: contributorDept,
        file: selectedFile
      });
      if (result && result.success === false) {
        setFieldErrors({ submit: result.error || "Unable to upload note. Please try again." });
        setIsSubmitting(false);
      }
    } catch (err) {
      setFieldErrors({ submit: err?.message || "Failed to save uploaded file. Please try again." });
      setIsSubmitting(false);
    }
  };

  const hasErrors = Boolean(
    fieldErrors.title || fieldErrors.subject || fieldErrors.pages || fieldErrors.file || fieldErrors.submit
  );

  return (
    <div
      className="module-modal-overlay"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="module-modal-box modal-upload"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-note-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-top">
          <div className="modal-title-wrap">
            <span className="modal-icon" aria-hidden="true">📤</span>
            <div>
              <h3 id="upload-note-modal-title">Upload Semester Notes</h3>
              <p>
                Contributing as <strong>{contributorName}</strong> ({contributorDept})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="modal-close"
            aria-label="Close upload dialog"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="modal-form-content">
          {hasErrors && (
            <div className="notes-error-banner" role="alert">
              {fieldErrors.submit || "Please fix the highlighted fields before uploading."}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="upload-note-title">Note Title *</label>
            <input
              ref={titleInputRef}
              id="upload-note-title"
              type="text"
              required
              placeholder="e.g. Complete Operating Systems & CPU Scheduling Notes"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: "" }));
              }}
              className={`input-text ${fieldErrors.title ? "input-invalid" : ""}`}
              aria-invalid={!!fieldErrors.title}
              aria-describedby={fieldErrors.title ? "upload-title-err" : undefined}
            />
            {fieldErrors.title && (
              <span id="upload-title-err" className="notes-field-error">{fieldErrors.title}</span>
            )}
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="upload-note-subject">Subject *</label>
              <select
                id="upload-note-subject"
                value={formData.subject}
                onChange={(e) => {
                  setFormData({ ...formData, subject: e.target.value });
                  if (fieldErrors.subject) setFieldErrors((prev) => ({ ...prev, subject: "" }));
                }}
                className={`input-text ${fieldErrors.subject ? "input-invalid" : ""}`}
                aria-invalid={!!fieldErrors.subject}
              >
                {subjects.filter((s) => s !== "All Subjects").map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {fieldErrors.subject && (
                <span className="notes-field-error">{fieldErrors.subject}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="upload-note-semester">Target Semester</label>
              <select
                id="upload-note-semester"
                value={formData.semester}
                onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                className="input-text"
              >
                <option value="1st Sem">1st Semester</option>
                <option value="2nd Sem">2nd Semester</option>
                <option value="3rd Sem">3rd Semester</option>
                <option value="4th Sem">4th Semester</option>
                <option value="5th Sem">5th Semester</option>
                <option value="6th Sem">6th Semester</option>
                <option value="7th/8th Sem">7th / 8th Semester</option>
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="upload-note-pages">Total Pages *</label>
              <input
                id="upload-note-pages"
                type="number"
                min="1"
                max="500"
                step="1"
                value={formData.pages}
                onChange={(e) => {
                  setFormData({ ...formData, pages: e.target.value });
                  if (fieldErrors.pages) setFieldErrors((prev) => ({ ...prev, pages: "" }));
                }}
                className={`input-text ${fieldErrors.pages ? "input-invalid" : ""}`}
                aria-invalid={!!fieldErrors.pages}
              />
              {fieldErrors.pages && (
                <span className="notes-field-error">{fieldErrors.pages}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="upload-note-topic">Key Topics Covered</label>
              <input
                id="upload-note-topic"
                type="text"
                placeholder="e.g. Deadlocks, Paging, Virtual Memory"
                value={formData.topic}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                className="input-text"
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="upload-note-description">Short Description</label>
            <textarea
              id="upload-note-description"
              rows="2"
              placeholder="Brief summary of what these notes cover..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input-text"
              style={{ width: "100%", resize: "vertical" }}
            />
          </div>

          <div className="form-field">
            <label htmlFor="upload-note-file">
              Attach Study Document * ({ALLOWED_NOTE_EXTENSIONS.join(", ")} · Max {formatFileSize(MAX_NOTE_FILE_BYTES)})
            </label>
            <div className={`file-upload-dropzone ${fieldErrors.file ? "dropzone-invalid" : ""}`}>
              <input
                ref={fileInputRef}
                id="upload-note-file"
                type="file"
                accept={ALLOWED_NOTE_EXTENSIONS.join(",")}
                onChange={handleFileChange}
                className="file-input-native"
                aria-invalid={!!fieldErrors.file}
              />
              {selectedFile ? (
                <div className="selected-file-summary">
                  <span className="selected-file-name">📄 {selectedFile.name}</span>
                  <span className="selected-file-size">{formatFileSize(selectedFile.size)}</span>
                </div>
              ) : (
                <>
                  <span className="dropzone-icon" aria-hidden="true">📎</span>
                  <p>Choose a PDF, TXT, Markdown, Word, or PowerPoint file</p>
                  <small>Non-empty file required · Saved persistently in browser storage</small>
                </>
              )}
            </div>
            {fieldErrors.file && (
              <span className="notes-field-error" role="alert">{fieldErrors.file}</span>
            )}
          </div>

          <div className="modal-buttons-row">
            <button type="button" onClick={onClose} className="btn-cancel">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-confirm-submit">
              {isSubmitting ? "Uploading..." : "Upload Note"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
