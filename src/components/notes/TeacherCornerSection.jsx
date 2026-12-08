import { useState, useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Search,
  Send,
  Upload,
  X
} from "lucide-react";
import { SEMESTER_LIST, TEACHER_RESOURCE_CATEGORIES } from "./notesData";
import {
  ALLOWED_NOTE_EXTENSIONS,
  MAX_NOTE_FILE_BYTES,
  formatFileSize,
  formatUploadDate,
  getAllSubjectsList,
  getFileExtension,
  getStudentAssignmentStatus,
  getSubjectsForSemester,
  validateNoteFile,
  validateTeacherResourceUpload
} from "../../utils/notesFileStore";

const STATUS_BADGE_MAP = {
  Submitted: { label: "Submitted", cls: "status-pill-verified", icon: CheckCircle2 },
  Overdue: { label: "Overdue", cls: "status-pill-rejected", icon: AlertTriangle },
  Pending: { label: "Pending", cls: "status-pill-pending", icon: Clock }
};

export default function TeacherCornerSection({
  user,
  isFaculty,
  registeredSemester,
  facultyMaterials,
  facultyAssignments,
  additionalResources,
  downloadedFacultyIds,
  onAddFacultyMaterial,
  onAddFacultyAssignment,
  onSubmitAssignment,
  onDownloadFacultyItem,
  onPreviewItem
}) {
  const defaultSem = registeredSemester || "Semester 4";

  // Filters: Student automatically starts on their registered semester & can switch or view All
  const [searchQuery, setSearchQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState(defaultSem);
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [deadlineFilter, setDeadlineFilter] = useState("all"); // "all" | "Pending" | "Upcoming" | "Submitted" | "Overdue"

  // Modals: null | "publish"
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [submittingAssignmentTarget, setSubmittingAssignmentTarget] = useState(null);
  const modalFirstInputRef = useRef(null);

  const todayIso = new Date().toISOString().split("T")[0];
  const nextWeekIso = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  })();

  const [publishForm, setPublishForm] = useState({
    category: "Lecture Notes",
    title: "",
    description: "",
    semester: defaultSem,
    subject: getSubjectsForSemester(defaultSem, [])[0]?.name || "DBMS",
    assignedDate: todayIso,
    dueDate: nextWeekIso,
    submissionInstructions: "Upload a single PDF or document containing your solution.",
    totalMarks: "25"
  });
  const [publishFile, setPublishFile] = useState(null);

  // Student Submission Form
  const [submissionFile, setSubmissionFile] = useState(null);
  const [submissionNote, setSubmissionNote] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const [isBusy, setIsBusy] = useState(false);

  // Unified normalized Teacher Resources list combining materials, assignments, and reference resources
  const unifiedResources = useMemo(() => {
    const normalizeCategory = (rawCat, fallbackCat) => {
      if (TEACHER_RESOURCE_CATEGORIES.includes(rawCat)) return rawCat;
      if (rawCat === "Important Questions" || rawCat === "Previous Year Question Papers") {
        return "Question Banks";
      }
      if (rawCat === "Reference Material" || rawCat === "Faculty Announcements") {
        return "Reference Materials";
      }
      return fallbackCat;
    };

    const matItems = (facultyMaterials || []).map((item) => ({
      ...item,
      sourceKind: "material",
      category: normalizeCategory(item.category, "Lecture Notes"),
      sortDate: item.uploadDate || "2026-03-01"
    }));

    const asgItems = (facultyAssignments || []).map((item) => ({
      ...item,
      sourceKind: "assignment",
      category: "Assignments",
      uploadDate: item.uploadDate || item.assignedDate || "2026-03-01",
      sortDate: item.assignedDate || item.uploadDate || "2026-03-01"
    }));

    const resItems = (additionalResources || []).map((item) => ({
      ...item,
      sourceKind: "resource",
      category: normalizeCategory(item.category, "Reference Materials"),
      sortDate: item.uploadDate || "2026-03-01"
    }));

    return [...asgItems, ...matItems, ...resItems].sort((a, b) =>
      String(b.sortDate).localeCompare(String(a.sortDate))
    );
  }, [facultyMaterials, facultyAssignments, additionalResources]);

  // Subject options matching the selected semester filter (or all curriculum + existing subjects)
  const availableSubjectOptions = useMemo(() => {
    if (semesterFilter === "All") {
      const set = new Set(getAllSubjectsList());
      unifiedResources.forEach((item) => {
        if (item.subject) set.add(item.subject);
      });
      return Array.from(set).sort((a, b) => a.localeCompare(b));
    }

    const base = getSubjectsForSemester(semesterFilter, []).map((s) => s.name);
    const set = new Set(base);
    unifiedResources.forEach((item) => {
      if (item.semester === semesterFilter && item.subject) {
        set.add(item.subject);
      }
    });
    return Array.from(set);
  }, [semesterFilter, unifiedResources]);

  // Assignment status summary for currently selected semester (or all)
  const assignmentStats = useMemo(() => {
    const scopedAsgs = (facultyAssignments || []).filter(
      (a) => semesterFilter === "All" || a.semester === semesterFilter
    );
    let pending = 0;
    let submitted = 0;
    let overdue = 0;
    let upcoming = 0;
    scopedAsgs.forEach((a) => {
      const info = getStudentAssignmentStatus(a, user);
      if (info.status === "Submitted") submitted += 1;
      else if (info.status === "Overdue") overdue += 1;
      else {
        pending += 1;
        if (info.isUpcoming) upcoming += 1;
      }
    });
    return { total: scopedAsgs.length, pending, submitted, overdue, upcoming };
  }, [facultyAssignments, semesterFilter, user]);

  // Filtered resource feed
  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedResources.filter((item) => {
      if (semesterFilter !== "All" && item.semester !== semesterFilter) return false;
      if (subjectFilter !== "All" && (item.subject || "").toLowerCase() !== subjectFilter.toLowerCase()) {
        return false;
      }
      if (categoryFilter !== "All" && item.category !== categoryFilter) return false;

      if (deadlineFilter !== "all") {
        if (item.sourceKind !== "assignment") return false;
        const tracking = getStudentAssignmentStatus(item, user);
        if (deadlineFilter === "Upcoming" && !tracking.isUpcoming) return false;
        if (deadlineFilter !== "Upcoming" && tracking.status !== deadlineFilter) return false;
      }

      if (q) {
        const haystack = [
          item.title,
          item.subject,
          item.description,
          item.facultyName,
          item.category,
          item.fileName
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    unifiedResources,
    semesterFilter,
    subjectFilter,
    categoryFilter,
    deadlineFilter,
    searchQuery,
    user
  ]);

  useEffect(() => {
    if (!showPublishModal && !submittingAssignmentTarget) return undefined;
    modalFirstInputRef.current?.focus();
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowPublishModal(false);
        setSubmittingAssignmentTarget(null);
        setFormErrors({});
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [showPublishModal, submittingAssignmentTarget]);

  const openPublishModal = (presetCategory = "Lecture Notes") => {
    if (!isFaculty) return;
    const targetSem = semesterFilter !== "All" ? semesterFilter : defaultSem;
    const semSubjects = getSubjectsForSemester(targetSem, []);
    setFormErrors({});
    setPublishForm({
      category: presetCategory,
      title: "",
      description: "",
      semester: targetSem,
      subject:
        subjectFilter !== "All"
          ? subjectFilter
          : semSubjects[0]?.name || "DBMS",
      assignedDate: todayIso,
      dueDate: nextWeekIso,
      submissionInstructions: "Submit a single clear document containing all answers.",
      totalMarks: "25"
    });
    setPublishFile(null);
    setShowPublishModal(true);
  };

  const handlePublishSemesterChange = (sem) => {
    const subs = getSubjectsForSemester(sem, []);
    setPublishForm((prev) => ({
      ...prev,
      semester: sem,
      subject: subs.some((s) => s.name === prev.subject) ? prev.subject : subs[0]?.name || ""
    }));
  };

  const handlePublishSubmit = async (e) => {
    e.preventDefault();
    if (!isFaculty || isBusy) return;

    const check = validateTeacherResourceUpload({
      ...publishForm,
      file: publishFile
    });
    if (!check.isValid) {
      setFormErrors(check.errors);
      return;
    }

    setIsBusy(true);
    try {
      if (publishForm.category === "Assignments") {
        await onAddFacultyAssignment({
          title: publishForm.title,
          description: publishForm.description,
          semester: publishForm.semester,
          subject: publishForm.subject,
          assignedDate: publishForm.assignedDate || todayIso,
          dueDate: publishForm.dueDate,
          submissionInstructions:
            publishForm.submissionInstructions.trim() ||
            "Upload your completed solution before the deadline.",
          totalMarks: Number(publishForm.totalMarks) || 25,
          file: publishFile
        });
      } else {
        await onAddFacultyMaterial({
          title: publishForm.title,
          description: publishForm.description,
          category: publishForm.category,
          semester: publishForm.semester,
          subject: publishForm.subject,
          file: publishFile
        });
      }
      setShowPublishModal(false);
      setSemesterFilter(publishForm.semester);
      setCategoryFilter("All");
    } finally {
      setIsBusy(false);
    }
  };

  const handleStudentSubmissionSubmit = async (e) => {
    e.preventDefault();
    if (isBusy || !submittingAssignmentTarget) return;
    const fileCheck = validateNoteFile(submissionFile);
    if (!fileCheck.valid) {
      setFormErrors({ submissionFile: fileCheck.error });
      return;
    }
    setIsBusy(true);
    try {
      await onSubmitAssignment(submittingAssignmentTarget.id, {
        file: submissionFile,
        note: submissionNote.trim()
      });
      setSubmittingAssignmentTarget(null);
      setSubmissionFile(null);
      setSubmissionNote("");
      setFormErrors({});
    } finally {
      setIsBusy(false);
    }
  };

  const modalSubjects = useMemo(
    () => getSubjectsForSemester(publishForm.semester, []),
    [publishForm.semester]
  );

  const resetTeacherFilters = () => {
    setSearchQuery("");
    setSemesterFilter(defaultSem);
    setSubjectFilter("All");
    setCategoryFilter("All");
    setDeadlineFilter("all");
  };

  return (
    <div className="teacher-corner-root">
      <section className="module-section-box">
        <div className="section-head-bar">
          <div>
            <span className="sub-badge">
              <GraduationCap size={13} aria-hidden="true" />
              Official Teacher Resources
            </span>
            <h2 className="sub-heading">
              {semesterFilter === "All"
                ? "All Semesters — Official Faculty Resources"
                : `${semesterFilter} — Official Faculty Resources`}
              {!isFaculty && semesterFilter === defaultSem && (
                <span className="registered-sem-hint"> (Your Registered Semester)</span>
              )}
            </h2>
          </div>

          {isFaculty ? (
            <div className="tc-faculty-actions-row">
              <button
                type="button"
                onClick={() => openPublishModal("Lecture Notes")}
                className="btn-action-primary"
              >
                <Upload size={14} aria-hidden="true" />
                <span>Publish Teacher Resource</span>
              </button>
            </div>
          ) : (
            <span className="role-readonly-pill">
              <BookOpen size={13} aria-hidden="true" />
              <span>Faculty Published · Student Access</span>
            </span>
          )}
        </div>

        {/* Assignment Deadline Summary Strip */}
        <div className="tc-tracking-summary-grid" aria-label="Assignment deadline tracker">
          <button
            type="button"
            className={`tc-track-card ${deadlineFilter === "Pending" ? "active" : ""}`}
            onClick={() =>
              setDeadlineFilter((prev) => (prev === "Pending" ? "all" : "Pending"))
            }
          >
            <span className="tc-track-label">Pending Deadlines</span>
            <strong className="tc-track-num">{assignmentStats.pending}</strong>
          </button>
          <button
            type="button"
            className={`tc-track-card tc-track-upcoming ${
              deadlineFilter === "Upcoming" ? "active" : ""
            }`}
            onClick={() =>
              setDeadlineFilter((prev) => (prev === "Upcoming" ? "all" : "Upcoming"))
            }
          >
            <span className="tc-track-label">Due Soon (≤ 3 Days)</span>
            <strong className="tc-track-num">{assignmentStats.upcoming}</strong>
          </button>
          <button
            type="button"
            className={`tc-track-card tc-track-submitted ${
              deadlineFilter === "Submitted" ? "active" : ""
            }`}
            onClick={() =>
              setDeadlineFilter((prev) => (prev === "Submitted" ? "all" : "Submitted"))
            }
          >
            <span className="tc-track-label">Submitted</span>
            <strong className="tc-track-num">{assignmentStats.submitted}</strong>
          </button>
          <button
            type="button"
            className={`tc-track-card tc-track-overdue ${
              deadlineFilter === "Overdue" ? "active" : ""
            }`}
            onClick={() =>
              setDeadlineFilter((prev) => (prev === "Overdue" ? "all" : "Overdue"))
            }
          >
            <span className="tc-track-label">Overdue</span>
            <strong className="tc-track-num">{assignmentStats.overdue}</strong>
          </button>
        </div>

        {/* Dedicated Search & Filter Controls for Teacher Resources */}
        <div className="tc-controls-bar" role="search" aria-label="Search and filter teacher resources">
          <div className="tc-search-input-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              className="notes-search-input"
              aria-label="Search teacher resources by title, subject or keyword"
              placeholder="Search assignments, lecture notes, question banks, faculty..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setSearchQuery("")}
                aria-label="Clear teacher resource search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="tc-select-filters-row">
            <select
              className="notes-sort-select"
              aria-label="Filter teacher resources by semester"
              value={semesterFilter}
              onChange={(e) => {
                setSemesterFilter(e.target.value);
                setSubjectFilter("All");
              }}
            >
              <option value="All">All Semesters</option>
              {SEMESTER_LIST.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                  {sem === defaultSem ? " (Registered)" : ""}
                </option>
              ))}
            </select>

            <select
              className="notes-sort-select"
              aria-label="Filter teacher resources by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="All">All Subjects</option>
              {availableSubjectOptions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>

            <select
              className="notes-sort-select"
              aria-label="Filter teacher resources by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                if (e.target.value !== "Assignments") setDeadlineFilter("all");
              }}
            >
              <option value="All">All Categories</option>
              {TEACHER_RESOURCE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Pills Bar */}
        <div className="tc-category-pills-row" role="tablist" aria-label="Teacher Resource Categories">
          <button
            type="button"
            className={`tc-pill ${categoryFilter === "All" && deadlineFilter === "all" ? "active" : ""}`}
            onClick={() => {
              setCategoryFilter("All");
              setDeadlineFilter("all");
            }}
          >
            All Resources ({filteredResources.length})
          </button>
          {TEACHER_RESOURCE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`tc-pill ${categoryFilter === cat ? "active" : ""}`}
              onClick={() => {
                setCategoryFilter(cat);
                if (cat !== "Assignments") setDeadlineFilter("all");
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Unified Teacher Resource Grid */}
        {filteredResources.length === 0 ? (
          <div className="empty-notes-state">
            <ClipboardList size={38} aria-hidden="true" />
            <h3>No Teacher Resources Match Your Filters</h3>
            <p>
              Try switching semester, selecting All Subjects, or clearing the search query.
            </p>
            <button type="button" className="btn-reset-filters" onClick={resetTeacherFilters}>
              Reset Teacher Filters
            </button>
          </div>
        ) : (
          <div className="tc-list-grid">
            {filteredResources.map((item) => {
              const isDownloaded = downloadedFacultyIds.has(String(item.id));
              const isAssignment = item.sourceKind === "assignment";
              const tracking = isAssignment ? getStudentAssignmentStatus(item, user) : null;
              const badgeCfg = tracking
                ? STATUS_BADGE_MAP[tracking.status] || STATUS_BADGE_MAP.Pending
                : null;
              const BadgeIcon = badgeCfg?.icon;
              const extLabel = item.fileName
                ? getFileExtension(item.fileName).replace(".", "").toUpperCase() || "FILE"
                : "NOTICE";

              return (
                <article key={item.id} className="tc-resource-card">
                  <div className="tc-card-top">
                    <div className="tc-badge-cluster">
                      <span className="tc-cat-badge">{item.category}</span>
                      <span className="tc-sem-badge">
                        {item.semester} · {item.subject}
                      </span>
                    </div>

                    {isAssignment && tracking && badgeCfg ? (
                      <span className={`note-verification-pill ${badgeCfg.cls}`}>
                        {BadgeIcon && <BadgeIcon size={12} aria-hidden="true" />}
                        <span>{badgeCfg.label}</span>
                      </span>
                    ) : (
                      <span className="tc-file-badge">
                        {extLabel} · {item.fileSizeLabel || "Document"}
                      </span>
                    )}
                  </div>

                  <h3 className="tc-card-title">{item.title}</h3>
                  <p className="tc-card-desc">{item.description}</p>

                  {isAssignment && tracking && (
                    <div className="tc-assignment-dates-box">
                      <div className="tc-date-row">
                        <Calendar size={14} aria-hidden="true" />
                        <span>
                          <strong>Due Date:</strong> {formatUploadDate(item.dueDate)}
                        </span>
                      </div>
                      <span
                        className={`tc-deadline-countdown ${
                          tracking.status === "Overdue"
                            ? "overdue"
                            : tracking.isUpcoming
                            ? "urgent"
                            : ""
                        }`}
                      >
                        {tracking.deadlineText}
                        {item.totalMarks ? ` · ${item.totalMarks} Marks` : ""}
                      </span>
                    </div>
                  )}

                  {isAssignment && tracking?.submission && (
                    <div className="tc-submission-receipt">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>
                        Submitted <strong>{tracking.submission.fileName}</strong> on{" "}
                        {formatUploadDate(tracking.submission.submittedAt)}
                      </span>
                    </div>
                  )}

                  <div className="tc-card-meta-row">
                    <span className="tc-meta-chip">
                      <GraduationCap size={13} aria-hidden="true" />
                      <span>{item.facultyName || "Course Faculty"}</span>
                    </span>
                    <span className="tc-meta-chip">
                      <Calendar size={13} aria-hidden="true" />
                      <span>{formatUploadDate(item.uploadDate || item.assignedDate)}</span>
                    </span>
                    {item.fileName && (
                      <span className="tc-meta-chip">
                        <FileText size={13} aria-hidden="true" />
                        <span>
                          {item.fileName}
                          {item.fileSizeLabel ? ` (${item.fileSizeLabel})` : ""}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="tc-card-actions">
                    <button
                      type="button"
                      className="btn-preview"
                      onClick={() => onPreviewItem(item, isAssignment ? "Faculty Assignment" : "Teacher Resource")}
                    >
                      <Eye size={14} aria-hidden="true" />
                      <span>Preview</span>
                    </button>

                    {item.fileName && (
                      <button
                        type="button"
                        className={`btn-download ${isDownloaded ? "downloaded" : ""}`}
                        onClick={() =>
                          onDownloadFacultyItem(
                            item,
                            isAssignment ? "Assignment Brief" : item.category
                          )
                        }
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>{isDownloaded ? "Downloaded" : "Download"}</span>
                      </button>
                    )}

                    {isAssignment && !isFaculty && (
                      <button
                        type="button"
                        className="btn-action-primary"
                        onClick={() => {
                          setFormErrors({});
                          setSubmissionFile(null);
                          setSubmissionNote(tracking?.submission?.note || "");
                          setSubmittingAssignmentTarget(item);
                        }}
                      >
                        <Send size={14} aria-hidden="true" />
                        <span>
                          {tracking?.status === "Submitted" ? "Update Submission" : "Submit Work"}
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* FACULTY PUBLISH RESOURCE MODAL */}
      {isFaculty && showPublishModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowPublishModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tc-publish-modal-title"
        >
          <div className="upload-modal tc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-header-left">
                <GraduationCap size={18} className="accent-icon" aria-hidden="true" />
                <div>
                  <h3 id="tc-publish-modal-title">Publish Teacher Resource</h3>
                  <p className="modal-subtitle">
                    Official faculty upload for students · Supports PDF, PPT/PPTX, DOC/DOCX, Images, TXT/MD
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowPublishModal(false)}
                aria-label="Close publish resource modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="upload-form" onSubmit={handlePublishSubmit} noValidate>
              <div className="form-row-two">
                <div className="form-group">
                  <label htmlFor="tc-res-category">Resource Category *</label>
                  <select
                    id="tc-res-category"
                    ref={modalFirstInputRef}
                    value={publishForm.category}
                    onChange={(e) =>
                      setPublishForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                  >
                    {TEACHER_RESOURCE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="tc-res-semester">Semester *</label>
                  <select
                    id="tc-res-semester"
                    value={publishForm.semester}
                    onChange={(e) => handlePublishSemesterChange(e.target.value)}
                  >
                    {SEMESTER_LIST.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                  {formErrors.semester && <span className="field-error">{formErrors.semester}</span>}
                </div>
              </div>

              <div className="form-row-two">
                <div className="form-group">
                  <label htmlFor="tc-res-subject">Subject *</label>
                  <select
                    id="tc-res-subject"
                    value={publishForm.subject}
                    onChange={(e) =>
                      setPublishForm((prev) => ({ ...prev, subject: e.target.value }))
                    }
                  >
                    {modalSubjects.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.subject && <span className="field-error">{formErrors.subject}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="tc-res-title">Resource Title *</label>
                  <input
                    id="tc-res-title"
                    type="text"
                    placeholder="e.g. Unit 4 Dynamic Programming Lecture Deck"
                    value={publishForm.title}
                    onChange={(e) =>
                      setPublishForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                  />
                  {formErrors.title && <span className="field-error">{formErrors.title}</span>}
                </div>
              </div>

              {publishForm.category === "Assignments" && (
                <div className="form-row-two">
                  <div className="form-group">
                    <label htmlFor="tc-asg-due">Assignment Due Date *</label>
                    <input
                      id="tc-asg-due"
                      type="date"
                      value={publishForm.dueDate}
                      onChange={(e) =>
                        setPublishForm((prev) => ({ ...prev, dueDate: e.target.value }))
                      }
                    />
                    {formErrors.dueDate && <span className="field-error">{formErrors.dueDate}</span>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="tc-asg-marks">Max Marks</label>
                    <input
                      id="tc-asg-marks"
                      type="number"
                      min="1"
                      max="100"
                      value={publishForm.totalMarks}
                      onChange={(e) =>
                        setPublishForm((prev) => ({ ...prev, totalMarks: e.target.value }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="tc-res-desc">Description *</label>
                <textarea
                  id="tc-res-desc"
                  rows={3}
                  placeholder="Describe topics, chapter scope, or instructions for students..."
                  value={publishForm.description}
                  onChange={(e) =>
                    setPublishForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                />
                {formErrors.description && (
                  <span className="field-error">{formErrors.description}</span>
                )}
              </div>

              {publishForm.category === "Assignments" && (
                <div className="form-group">
                  <label htmlFor="tc-asg-instructions">Submission Instructions</label>
                  <input
                    id="tc-asg-instructions"
                    type="text"
                    value={publishForm.submissionInstructions}
                    onChange={(e) =>
                      setPublishForm((prev) => ({
                        ...prev,
                        submissionInstructions: e.target.value
                      }))
                    }
                  />
                </div>
              )}

              <div className="form-group">
                <label htmlFor="tc-res-file">
                  Attach Resource File ({ALLOWED_NOTE_EXTENSIONS.join(", ")}, max{" "}
                  {formatFileSize(MAX_NOTE_FILE_BYTES)}) *
                </label>
                <input
                  id="tc-res-file"
                  type="file"
                  accept={ALLOWED_NOTE_EXTENSIONS.join(",")}
                  onChange={(e) => {
                    setPublishFile(e.target.files?.[0] || null);
                    setFormErrors((prev) => ({ ...prev, file: "" }));
                  }}
                />
                {publishFile && (
                  <p className="selected-file-pill">
                    Selected: <strong>{publishFile.name}</strong> ({formatFileSize(publishFile.size)})
                  </p>
                )}
                {formErrors.file && <span className="field-error">{formErrors.file}</span>}
              </div>

              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setShowPublishModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-submit-upload" disabled={isBusy}>
                  <Upload size={15} />
                  <span>{isBusy ? "Publishing..." : "Publish Resource"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT ASSIGNMENT SUBMISSION MODAL */}
      {submittingAssignmentTarget && (
        <div
          className="modal-overlay"
          onClick={() => setSubmittingAssignmentTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tc-submit-asg-title"
        >
          <div className="upload-modal tc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-header-left">
                <Send size={18} className="accent-icon" aria-hidden="true" />
                <div>
                  <h3 id="tc-submit-asg-title">Submit Assignment</h3>
                  <p className="modal-subtitle">
                    {submittingAssignmentTarget.title} · {submittingAssignmentTarget.subject}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSubmittingAssignmentTarget(null)}
                aria-label="Close submission modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="upload-form" onSubmit={handleStudentSubmissionSubmit} noValidate>
              <div className="tc-submission-brief">
                <p>
                  <strong>Instructions:</strong>{" "}
                  {submittingAssignmentTarget.submissionInstructions}
                </p>
                <p>
                  <strong>Due Date:</strong> {formatUploadDate(submittingAssignmentTarget.dueDate)}
                </p>
              </div>

              <div className="form-group">
                <label htmlFor="tc-submission-file">
                  Upload Your Submission ({ALLOWED_NOTE_EXTENSIONS.join(", ")}) *
                </label>
                <input
                  id="tc-submission-file"
                  type="file"
                  accept={ALLOWED_NOTE_EXTENSIONS.join(",")}
                  onChange={(e) => {
                    setSubmissionFile(e.target.files?.[0] || null);
                    setFormErrors({});
                  }}
                />
                {submissionFile && (
                  <p className="selected-file-pill">
                    Ready: <strong>{submissionFile.name}</strong> (
                    {formatFileSize(submissionFile.size)})
                  </p>
                )}
                {formErrors.submissionFile && (
                  <span className="field-error">{formErrors.submissionFile}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="tc-submission-note">Submission Note (Optional)</label>
                <input
                  id="tc-submission-note"
                  type="text"
                  placeholder="Any remarks for faculty..."
                  value={submissionNote}
                  onChange={(e) => setSubmissionNote(e.target.value)}
                />
              </div>

              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setSubmittingAssignmentTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-submit-upload" disabled={isBusy}>
                  <Send size={15} />
                  <span>{isBusy ? "Submitting..." : "Submit Assignment"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
