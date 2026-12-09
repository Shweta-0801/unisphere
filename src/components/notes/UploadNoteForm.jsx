import { useState, useEffect, useRef, useMemo } from "react";
import { Image as ImageIcon, Upload, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { MARKETPLACE_CATEGORIES, SEMESTER_LIST } from "./notesData";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_NOTE_EXTENSIONS,
  MAX_COVER_IMAGE_BYTES,
  MAX_NOTE_FILE_BYTES,
  formatFileSize,
  getAllSubjectsList,
  readFileAsDataUrl,
  validateCoverImage,
  validateMarketplaceUpload,
  validateNoteFile
} from "../../utils/notesFileStore";

export default function UploadNoteForm({
  initialSubject = "",
  notes = [],
  onClose,
  onSubmit
}) {
  const { user } = useAuth();
  const titleInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);

  const contributorName = user?.name || "Student";
  const contributorDept = user?.department || "Campus Verified";

  const allSubjects = useMemo(() => {
    const set = new Set(getAllSubjectsList());
    (notes || []).forEach((n) => {
      if (n.subject) set.add(n.subject);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [notes]);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subject: initialSubject && initialSubject !== "All" ? initialSubject : allSubjects[0] || "DBMS",
    semester: "",
    category: MARKETPLACE_CATEGORIES[0],
    topic: "",
    pricingType: "free",
    price: "0",
    pages: "15"
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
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

  const handlePricingChange = (nextType) => {
    setFormData((prev) => ({
      ...prev,
      pricingType: nextType,
      price: nextType === "free" ? "0" : prev.price && Number(prev.price) > 0 ? prev.price : "49"
    }));
    setFieldErrors((prev) => ({ ...prev, price: "" }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    if (!file) {
      setFieldErrors((prev) => ({ ...prev, file: "Please attach a resource file to upload." }));
      return;
    }
    const check = validateNoteFile(file);
    setFieldErrors((prev) => ({ ...prev, file: check.valid ? "" : check.error }));
  };

  const handleCoverImageChange = async (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setCoverImageFile(null);
      setCoverPreviewUrl("");
      setFieldErrors((prev) => ({ ...prev, coverImage: "" }));
      return;
    }
    const check = validateCoverImage(file);
    if (!check.valid) {
      setCoverImageFile(null);
      setCoverPreviewUrl("");
      setFieldErrors((prev) => ({ ...prev, coverImage: check.error }));
      return;
    }
    setCoverImageFile(file);
    setFieldErrors((prev) => ({ ...prev, coverImage: "" }));
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCoverPreviewUrl(dataUrl);
    } catch {
      setCoverPreviewUrl("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validation = validateMarketplaceUpload({
      title: formData.title,
      description: formData.description,
      subject: formData.subject,
      semester: formData.semester,
      category: formData.category,
      pricingType: formData.pricingType,
      price: formData.pricingType === "free" ? 0 : formData.price,
      file: selectedFile,
      coverImage: coverImageFile
    });

    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    setIsSubmitting(true);
    try {
      let coverImageDataUrl = coverPreviewUrl || null;
      if (coverImageFile && !coverImageDataUrl) {
        coverImageDataUrl = await readFileAsDataUrl(coverImageFile);
      }

      const finalPrice = formData.pricingType === "free" ? 0 : Math.round(Number(formData.price));

      await onSubmit({
        title: formData.title.trim(),
        description: formData.description.trim(),
        subject: formData.subject,
        semester: formData.semester,
        category: formData.category,
        topic: formData.topic.trim() || formData.category,
        price: finalPrice,
        pages: Math.max(1, Math.min(500, Number(formData.pages) || 12)),
        file: selectedFile,
        coverImage: coverImageDataUrl
      });
    } catch (err) {
      setFieldErrors({
        submit: err?.message || "Could not complete upload. Please verify your file and try again."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="upload-modal upload-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <Upload size={18} className="accent-icon" aria-hidden="true" />
            <div>
              <h3 id="upload-modal-title">Upload to Student Marketplace</h3>
              <p className="modal-subtitle">
                Share notes across any semester · Contributor: <strong>{contributorName}</strong> (
                {contributorDept})
              </p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close upload modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="upload-form" onSubmit={handleSubmit} noValidate>
          <div className="form-row-two">
            <div className="form-group">
              <label htmlFor="mp-note-title">Resource Title *</label>
              <input
                id="mp-note-title"
                ref={titleInputRef}
                type="text"
                placeholder="e.g. Complete Compiler Design Lexical & Parsing Notes"
                value={formData.title}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, title: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, title: "" }));
                }}
              />
              {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="mp-note-category">Category *</label>
              <select
                id="mp-note-category"
                value={formData.category}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, category: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, category: "" }));
                }}
              >
                {MARKETPLACE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && <span className="field-error">{fieldErrors.category}</span>}
            </div>
          </div>

          <div className="form-row-two">
            <div className="form-group">
              <label htmlFor="mp-note-subject">Subject *</label>
              <select
                id="mp-note-subject"
                value={formData.subject}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, subject: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, subject: "" }));
                }}
              >
                {allSubjects.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
              {fieldErrors.subject && <span className="field-error">{fieldErrors.subject}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="mp-note-semester">Semester (Optional)</label>
              <select
                id="mp-note-semester"
                value={formData.semester}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, semester: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, semester: "" }));
                }}
              >
                <option value="">Optional — Applicable to All / Not Specified</option>
                {SEMESTER_LIST.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
              </select>
              {fieldErrors.semester && <span className="field-error">{fieldErrors.semester}</span>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="mp-note-desc">Description *</label>
            <textarea
              id="mp-note-desc"
              rows={3}
              placeholder="Summarize key units, exam value, solved examples, or handwritten/digital structure..."
              value={formData.description}
              onChange={(e) => {
                setFormData((prev) => ({ ...prev, description: e.target.value }));
                setFieldErrors((prev) => ({ ...prev, description: "" }));
              }}
            />
            {fieldErrors.description && (
              <span className="field-error">{fieldErrors.description}</span>
            )}
          </div>

          {/* Pricing Selection: Free / Paid */}
          <div className="pricing-config-box">
            <div className="pricing-toggle-group">
              <span className="pricing-label-title">Resource Pricing *</span>
              <div className="pricing-options-row" role="radiogroup" aria-label="Resource pricing">
                <button
                  type="button"
                  role="radio"
                  aria-checked={formData.pricingType === "free"}
                  className={`pricing-choice-btn ${formData.pricingType === "free" ? "active" : ""}`}
                  onClick={() => handlePricingChange("free")}
                >
                  Free (₹0)
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={formData.pricingType === "paid"}
                  className={`pricing-choice-btn ${formData.pricingType === "paid" ? "active" : ""}`}
                  onClick={() => handlePricingChange("paid")}
                >
                  Paid Note
                </button>
              </div>
            </div>

            {formData.pricingType === "free" ? (
              <div className="pricing-free-note">
                Price automatically set to <strong>₹0 (Free)</strong> for open campus access.
              </div>
            ) : (
              <div className="form-group pricing-amount-field">
                <label htmlFor="mp-note-price">Price (₹) *</label>
                <input
                  id="mp-note-price"
                  type="number"
                  min="1"
                  max="9999"
                  step="1"
                  placeholder="e.g. 49"
                  value={formData.price}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, price: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, price: "" }));
                  }}
                />
                {fieldErrors.price && <span className="field-error">{fieldErrors.price}</span>}
              </div>
            )}
          </div>

          <div className="form-row-two">
            <div className="form-group">
              <label htmlFor="mp-note-topic">Key Topics (Optional)</label>
              <input
                id="mp-note-topic"
                type="text"
                placeholder="e.g. SQL Joins, B+ Trees, Deadlocks"
                value={formData.topic}
                onChange={(e) => setFormData((prev) => ({ ...prev, topic: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="mp-note-pages">Estimated Pages</label>
              <input
                id="mp-note-pages"
                type="number"
                min="1"
                max="500"
                value={formData.pages}
                onChange={(e) => setFormData((prev) => ({ ...prev, pages: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-row-two">
            <div className="form-group">
              <label htmlFor="mp-note-file">
                Study Resource File * ({ALLOWED_NOTE_EXTENSIONS.join(", ")}, max{" "}
                {formatFileSize(MAX_NOTE_FILE_BYTES)})
              </label>
              <input
                id="mp-note-file"
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_NOTE_EXTENSIONS.join(",")}
                onChange={handleFileChange}
              />
              {selectedFile && !fieldErrors.file && (
                <p className="selected-file-pill">
                  File: <strong>{selectedFile.name}</strong> ({formatFileSize(selectedFile.size)})
                </p>
              )}
              {fieldErrors.file && <span className="field-error">{fieldErrors.file}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="mp-note-cover">
                Cover Image (Optional · {ALLOWED_IMAGE_EXTENSIONS.join(", ")}, max{" "}
                {formatFileSize(MAX_COVER_IMAGE_BYTES)})
              </label>
              <input
                id="mp-note-cover"
                ref={coverInputRef}
                type="file"
                accept={ALLOWED_IMAGE_EXTENSIONS.join(",")}
                onChange={handleCoverImageChange}
              />
              {coverPreviewUrl && (
                <div className="cover-upload-preview">
                  <img src={coverPreviewUrl} alt="Selected cover preview" />
                  <button
                    type="button"
                    className="btn-clear-cover"
                    onClick={() => {
                      setCoverImageFile(null);
                      setCoverPreviewUrl("");
                      if (coverInputRef.current) coverInputRef.current.value = "";
                    }}
                  >
                    <ImageIcon size={12} /> Remove
                  </button>
                </div>
              )}
              {fieldErrors.coverImage && (
                <span className="field-error">{fieldErrors.coverImage}</span>
              )}
            </div>
          </div>

          {fieldErrors.submit && <p className="field-error">{fieldErrors.submit}</p>}

          <div className="modal-footer-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-submit-upload" disabled={isSubmitting}>
              <Upload size={15} />
              <span>{isSubmitting ? "Publishing..." : "Publish to Marketplace"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
