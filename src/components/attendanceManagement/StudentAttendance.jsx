import { useState } from "react";
import {
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Calendar,
  Save,
  Filter,
  ArrowUpDown,
  UserPlus,
  Pencil,
  Trash2,
  Mail,
  Upload,
  Download,
  Lock,
  RefreshCw,
  X,
  Info
} from "lucide-react";
import {
  teacherProfile,
  classesList as fallbackClassesList,
  calculateAttendancePercentage,
  getStudentsByClass,
  getRollCallSessionKey
} from "../../data/teacherDashboardData";
import { useAuth } from "../../context/AuthContext";
import {
  addStudentToAttendanceRegister,
  updateStudentInAttendanceRegister,
  removeStudentFromClassMembership,
  buildMissingEmailCsvTemplate,
  parseStudentEmailCsv,
  importStudentEmailsCsv,
  resetDemoRegisterData
} from "../../services/attendanceService";

export default function StudentAttendance({
  students,
  classes = fallbackClassesList,
  selectedClass,
  rollCallSessions = {},
  onSelectClass,
  onSaveAttendance,
  onRefreshRoster
}) {
  const { user } = useAuth();
  const teacherName = user?.name || teacherProfile.name;
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState("all"); // "all" | "shortage" | "safe" | "high"
  const [sortBy, setSortBy] = useState("rollAsc"); // "rollAsc" | "nameAsc" | "pctDesc" | "pctAsc"
  const [rollCallDate, setRollCallDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  // Draft overrides keyed by `${className}::${date}` -> { [studentId]: "Present" | "Absent" }
  const [draftBySession, setDraftBySession] = useState({});
  const [notification, setNotification] = useState(null); // { message, type: "success" | "error" | "info" }

  const showToast = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Add / Edit Student Modal State
  const [studentModalMode, setStudentModalMode] = useState(null); // null | "add" | "edit"
  const [editingStudent, setEditingStudent] = useState(null);
  const [formName, setFormName] = useState("");
  const [formRollNo, setFormRollNo] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formClassId, setFormClassId] = useState(selectedClass || "CSE-A");
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Authorized Bulk Email Modal State ("csv" | "batch")
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [bulkTab, setBulkTab] = useState("csv");
  const [csvRawText, setCsvRawText] = useState("");
  const [overwriteUnverified, setOverwriteUnverified] = useState(false);
  const [csvImportResult, setCsvImportResult] = useState(null);
  const [csvImportError, setCsvImportError] = useState("");
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [batchEmailMap, setBatchEmailMap] = useState({});
  const [batchScope, setBatchScope] = useState("class"); // "class" | "allMissing"

  const availableClasses = classes && classes.length > 0 ? classes : fallbackClassesList;
  const classStudents = getStudentsByClass(students, selectedClass);
  const classRealEmailCount = classStudents.filter((s) => Boolean(s.email) && !s.emailIsDemo).length;
  const classDemoEmailCount = classStudents.filter((s) => Boolean(s.email) && s.emailIsDemo).length;
  const classMissingEmailCount = classStudents.filter((s) => !s.email).length;
  const totalWithEmailCount = students.filter((s) => Boolean(s.email) && !s.emailIsDemo).length;
  const totalDemoEmailCount = students.filter((s) => Boolean(s.email) && s.emailIsDemo).length;
  const totalMissingEmailCount = students.filter((s) => !s.email).length;

  const sessionKey = getRollCallSessionKey(selectedClass, rollCallDate);
  const existingSession = rollCallDate ? rollCallSessions[sessionKey] || null : null;
  const sessionDraft = draftBySession[sessionKey] || {};
  const hasUnsavedChanges = Object.keys(sessionDraft).length > 0;

  // Saved sessions for the currently selected class (newest date first)
  const savedClassDates = Object.values(rollCallSessions)
    .filter((s) => s && s.className === selectedClass)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const getStudentRollStatus = (studentId) => {
    return sessionDraft[studentId] || existingSession?.records?.[studentId] || "Present";
  };

  // Build complete map of all students in selectedClass for saving
  const buildFullSessionStatusMap = () => {
    const map = {};
    classStudents.forEach((st) => {
      map[st.id] = getStudentRollStatus(st.id);
    });
    return map;
  };

  const sessionPresentCount = classStudents.reduce(
    (count, st) => count + (getStudentRollStatus(st.id) === "Present" ? 1 : 0),
    0
  );
  const sessionAbsentCount = classStudents.length - sessionPresentCount;

  const filteredStudents = classStudents.filter((student) => {
    const query = searchQuery.toLowerCase().trim();
    const nameMatch = student.name.toLowerCase().includes(query);
    const rollMatch = String(student.rollNo).includes(query);
    const emailMatch = (student.email || "").toLowerCase().includes(query);
    if (query && !nameMatch && !rollMatch && !emailMatch) return false;

    const pct = calculateAttendancePercentage(student.attendance.present, student.attendance.total);
    if (filterMode === "shortage") return pct < 75;
    if (filterMode === "safe") return pct >= 75;
    if (filterMode === "high") return pct >= 90;
    if (filterMode === "missingEmail") return !student.email;
    if (filterMode === "demoEmail") return Boolean(student.emailIsDemo);

    return true;
  });

  const sortedStudents = [...filteredStudents].sort((a, b) => {
    const pctA = calculateAttendancePercentage(a.attendance.present, a.attendance.total);
    const pctB = calculateAttendancePercentage(b.attendance.present, b.attendance.total);

    if (sortBy === "rollAsc") return a.rollNo - b.rollNo;
    if (sortBy === "nameAsc") return a.name.localeCompare(b.name);
    if (sortBy === "pctDesc") return pctB - pctA;
    if (sortBy === "pctAsc") return pctA - pctB;
    return 0;
  });

  // Stage Present / Absent status for a single student for (selectedClass, rollCallDate)
  const handleSetStudentStatus = (studentId, status) => {
    if (!rollCallDate) {
      showToast("Please choose a roll call date before marking attendance.", "error");
      return;
    }
    setDraftBySession((prev) => ({
      ...prev,
      [sessionKey]: {
        ...(prev[sessionKey] || {}),
        [studentId]: status
      }
    }));
  };

  // Stage all Present or all Absent for (selectedClass, rollCallDate)
  const handleMarkAll = (status) => {
    if (!rollCallDate) {
      showToast("Please choose a roll call date first.", "error");
      return;
    }
    const nextValue = status === "absent" ? "Absent" : "Present";
    const batch = {};
    classStudents.forEach((st) => {
      batch[st.id] = nextValue;
    });
    setDraftBySession((prev) => ({
      ...prev,
      [sessionKey]: batch
    }));
    showToast(
      `Staged all ${classStudents.length} students in ${selectedClass} as ${nextValue} for ${rollCallDate}. Click "Save Attendance" to record.`,
      "info"
    );
  };

  // Persist roll call for (selectedClass, rollCallDate)
  const handleSave = () => {
    if (!rollCallDate) {
      showToast("Please select a valid roll call date before saving.", "error");
      return;
    }
    const statusMap = buildFullSessionStatusMap();
    const result = onSaveAttendance(selectedClass, rollCallDate, statusMap);

    if (!result || !result.ok) {
      showToast(result?.error || "Failed to save attendance record.", "error");
      return;
    }

    setDraftBySession((prev) => {
      const next = { ...prev };
      delete next[sessionKey];
      return next;
    });

    const actionWord = result.isUpdate ? "Updated" : "Recorded";
    showToast(
      `${actionWord} attendance for ${selectedClass} on ${rollCallDate} (${result.session.presentCount} Present, ${result.session.absentCount} Absent).`,
      "success"
    );
  };

  const openAddModal = () => {
    setStudentModalMode("add");
    setEditingStudent(null);
    setFormName("");
    setFormRollNo("");
    setFormEmail("");
    setFormPhone("");
    setFormClassId(selectedClass || availableClasses[0]);
    setFormError("");
  };

  const openEditModal = (student) => {
    setStudentModalMode("edit");
    setEditingStudent(student);
    setFormName(student.name || "");
    setFormRollNo(String(student.rollNo || ""));
    setFormEmail(student.email || "");
    setFormPhone(student.phone || "");
    setFormClassId(student.classId || student.className || selectedClass);
    setFormError("");
  };

  const handleSubmitStudentModal = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formName.trim()) {
      setFormError("Student name is required.");
      return;
    }

    setFormSaving(true);
    try {
      if (studentModalMode === "add") {
        await addStudentToAttendanceRegister({
          name: formName.trim(),
          rollNo: formRollNo.trim() || null,
          email: formEmail.trim() || null,
          phone: formPhone.trim() || null,
          classId: formClassId
        });
        showToast(`Added ${formName.trim()} to ${formClassId}.`, "success");
      } else if (editingStudent) {
        await updateStudentInAttendanceRegister({
          studentId: editingStudent.id,
          name: formName.trim(),
          rollNo: formRollNo.trim(),
          universityRollCode: editingStudent.universityRollCode,
          email: formEmail.trim() || null,
          phone: formPhone.trim() || null,
          department: editingStudent.department,
          semester: editingStudent.semester,
          originalClassId: editingStudent.classId || editingStudent.className,
          targetClassId: formClassId
        });
        showToast(`Updated ${formName.trim()} in Attendance Register.`, "success");
      }

      setStudentModalMode(null);
      if (onRefreshRoster) {
        await onRefreshRoster();
      }
    } catch (err) {
      setFormError(err?.message || "Failed to save student record.");
    } finally {
      setFormSaving(false);
    }
  };

  const handleRemoveStudent = async (student) => {
    if (!window.confirm(`Remove ${student.name} from ${selectedClass}? They will no longer receive future assignments or email notifications for ${selectedClass}.`)) {
      return;
    }
    try {
      await removeStudentFromClassMembership(student.id, selectedClass);
      showToast(`Removed ${student.name} from ${selectedClass}.`, "success");
      if (onRefreshRoster) {
        await onRefreshRoster();
      }
    } catch (err) {
      showToast(err?.message || "Unable to remove student from class.", "error");
    }
  };

  const openCsvImportModal = () => {
    setBulkTab("csv");
    setCsvRawText("");
    setOverwriteUnverified(false);
    setCsvImportResult(null);
    setCsvImportError("");
    setBatchEmailMap({});
    setIsCsvModalOpen(true);
  };

  const batchRosterList =
    batchScope === "allMissing"
      ? students.filter((s) => !s.email).sort((a, b) => a.rollNo - b.rollNo)
      : classStudents.slice().sort((a, b) => a.rollNo - b.rollNo);

  const pendingBatchEntries = Object.entries(batchEmailMap)
    .map(([rollNo, email]) => ({
      roll_no: Number(rollNo),
      email: String(email || "").trim().toLowerCase()
    }))
    .filter((entry) => entry.email.length > 0);

  const handleSaveBatchGrid = async () => {
    setCsvImportError("");
    setCsvImportResult(null);
    if (pendingBatchEntries.length === 0) {
      setCsvImportError("Enter at least one student email address to save.");
      return;
    }

    const csvTextPayload = [
      "roll_no,email",
      ...pendingBatchEntries.map((r) => `${r.roll_no},${r.email}`)
    ].join("\n");
    const check = parseStudentEmailCsv(csvTextPayload, students);
    if (check.invalidRows.length > 0) {
      setCsvImportError(
        check.invalidRows.map((err) => `Roll ${err.roll_no}: ${err.reason}`).join(" • ")
      );
      return;
    }

    setIsImportingCsv(true);
    try {
      const summary = await importStudentEmailsCsv(check.validRows, {
        overwriteUnverified: true
      });
      setCsvImportResult(summary);
      setBatchEmailMap({});
      showToast(
        `Saved ${summary.updatedCount} email address(es) matched by roll number.`,
        "success"
      );
      if (onRefreshRoster) {
        await onRefreshRoster();
      }
    } catch (err) {
      setCsvImportError(err?.message || "Failed to save batch emails.");
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleDownloadMissingTemplate = (scope = "all") => {
    const source = scope === "class" ? classStudents : students;
    const csvContent = buildMissingEmailCsvTemplate(source);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download =
      scope === "class"
        ? `missing_emails_${selectedClass}.csv`
        : "missing_emails_all_classes.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvImportError("");
    setCsvImportResult(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      setCsvRawText(String(evt.target?.result || ""));
    };
    reader.onerror = () => {
      setCsvImportError("Failed to read CSV file.");
    };
    reader.readAsText(file);
  };

  const parsedCsvPreview = parseStudentEmailCsv(csvRawText, students);

  const handleExecuteCsvImport = async () => {
    setCsvImportError("");
    if (parsedCsvPreview.validRows.length === 0) {
      setCsvImportError("No valid roll_no + email rows found to import.");
      return;
    }

    setIsImportingCsv(true);
    try {
      const summary = await importStudentEmailsCsv(parsedCsvPreview.validRows, {
        overwriteUnverified
      });
      setCsvImportResult(summary);
      showToast(
        `CSV import complete: ${summary.updatedCount} updated, ${summary.skippedVerifiedCount + summary.skippedExistingCount} preserved.`,
        "success"
      );
      if (onRefreshRoster) {
        await onRefreshRoster();
      }
    } catch (err) {
      setCsvImportError(err?.message || "Failed to import student emails.");
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleResetDemoData = async () => {
    if (
      !window.confirm(
        "Reset Attendance Register to the 80 default seeded demo students and clear custom student edits?"
      )
    ) {
      return;
    }
    resetDemoRegisterData();
    if (onRefreshRoster) {
      await onRefreshRoster();
    }
    showToast("Restored 80 default Attendance Register demo students in localStorage.", "success");
  };

  return (
    <div className="tchr-students-att-view">
      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          aria-live={notification.type === "error" ? "assertive" : "polite"}
          className={`tchr-alert-toast ${
            notification.type === "error" ? "tchr-alert-toast--error" : ""
          }`}
        >
          {notification.type === "error" ? (
            <AlertTriangle size={16} className="text-danger" />
          ) : (
            <CheckCircle2 size={16} className="text-success" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Header with Class Selector */}
      <div className="tchr-section-header-box">
        <div className="tchr-header-left">
          <span className="tchr-sub-tag">
            Subject: {user?.subject || teacherProfile.subject} ({teacherProfile.subjectCode})
          </span>
          <h2 className="tchr-section-heading">Class Roll Call &amp; Attendance Register</h2>
          <p className="tchr-section-description">
            Shared local register for <strong>{teacherName}</strong> • Persisted in browser localStorage ({students.length} students)
          </p>
        </div>

        {/* Section Tabs */}
        <div className="tchr-class-pills-bar">
          <span className="tchr-pills-label">Select Class:</span>
          <div className="tchr-pills-group">
            {availableClasses.map((cls) => {
              const count = getStudentsByClass(students, cls).length;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => onSelectClass(cls)}
                  className={`tchr-class-pill-btn ${selectedClass === cls ? "active" : ""}`}
                >
                  <span>{cls}</span>
                  <span className="tchr-pill-count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Control Bar: Date, Roll Call Actions, Search, Filter */}
      <div className="tchr-controls-card">
        <div className="tchr-controls-row-top">
          <div className="tchr-date-box">
            <label htmlFor="roll-date" className="tchr-control-label">
              <Calendar size={14} />
              <span>Roll Call Date:</span>
            </label>
            <input
              id="roll-date"
              type="date"
              value={rollCallDate}
              onChange={(e) => setRollCallDate(e.target.value)}
              className="tchr-date-input"
            />
          </div>

          <div className="tchr-quick-mark-actions">
            <span className="tchr-control-label">Actions:</span>
            <div className="tchr-btn-group">
              <button
                type="button"
                onClick={openAddModal}
                className="tchr-btn-mark-all-pres"
                title="Add student to this class in Attendance Register"
              >
                <UserPlus size={13} />
                <span>Add Student</span>
              </button>

              <button
                type="button"
                onClick={openCsvImportModal}
                className="tchr-btn-outline sm"
                title="Import student email addresses via CSV"
                style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
              >
                <Upload size={13} />
                <span>Import Emails (CSV)</span>
              </button>

              {onRefreshRoster && (
                <button
                  type="button"
                  onClick={onRefreshRoster}
                  className="tchr-btn-outline sm"
                  title="Reload latest students and emails from localStorage"
                  style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
                >
                  <RefreshCw size={13} />
                  <span>Refresh</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleResetDemoData}
                className="tchr-btn-outline sm"
                title="Reset roster back to the 80 default demo students"
              >
                Reset Demo Data
              </button>

              <button
                type="button"
                onClick={() => handleMarkAll("present")}
                className="tchr-btn-mark-all-pres"
                title="Mark all students in section as Present for the selected date"
              >
                <CheckCircle2 size={13} />
                <span>All Present</span>
              </button>

              <button
                type="button"
                onClick={() => handleMarkAll("absent")}
                className="tchr-btn-mark-all-abs"
                title="Mark all students in section as Absent for the selected date"
              >
                <XCircle size={13} />
                <span>All Absent</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="tchr-btn-save-records"
              >
                <Save size={14} />
                <span>{existingSession ? "Update Attendance" : "Save Attendance"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Session Status & Scope Note */}
        <div className="tchr-session-status-row">
          <div className="tchr-session-status-left">
            <span className={`tchr-session-pill ${existingSession ? "is-saved" : "is-draft"}`}>
              {existingSession
                ? `Saved session for ${selectedClass} (${rollCallDate})${hasUnsavedChanges ? " • Unsaved edits" : ""}`
                : `New roll call for ${selectedClass} (${rollCallDate || "No date"})`}
            </span>
            <span className="tchr-session-counts">
              Session Tally: <strong className="text-success">{sessionPresentCount} Present</strong> •{" "}
              <strong className="text-danger">{sessionAbsentCount} Absent</strong>
            </span>
          </div>

          <span className="tchr-scope-note">
            <Info size={12} />
            <span>Saved to faculty register by class &amp; date (independent of student self-tracking).</span>
          </span>
        </div>

        {/* Saved Roll Call Dates Quick Chips */}
        {savedClassDates.length > 0 && (
          <div className="tchr-saved-dates-row">
            <span className="tchr-control-label">Saved Dates ({selectedClass}):</span>
            <div className="tchr-saved-dates-chips">
              {savedClassDates.slice(0, 6).map((sess) => (
                <button
                  key={sess.id}
                  type="button"
                  onClick={() => setRollCallDate(sess.date)}
                  className={`tchr-saved-date-chip ${sess.date === rollCallDate ? "active" : ""}`}
                >
                  <span>{sess.date}</span>
                  <span className="tchr-saved-date-tally">
                    {sess.presentCount}/{sess.totalStudents}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search, Filter, Sort Row */}
        <div className="tchr-controls-row-bottom">
          <div className="tchr-search-input-wrap">
            <Search size={15} className="tchr-search-icon" />
            <input
              type="text"
              aria-label={`Search students in ${selectedClass}`}
              placeholder={`Search in ${selectedClass} by name, roll no, or email...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="tchr-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="tchr-search-clear-btn"
              >
                ✕
              </button>
            )}
          </div>

          <div className="tchr-filter-select-wrap">
            <Filter size={14} />
            <select
              aria-label="Filter students by attendance standing"
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="tchr-filter-select"
            >
              <option value="all">All Students ({classStudents.length})</option>
              <option value="missingEmail">Missing Email ({classMissingEmailCount})</option>
              <option value="demoEmail">
                Demo Placeholders ({classStudents.filter((s) => s.emailIsDemo).length})
              </option>
              <option value="shortage">Shortage (&lt;75% Attendance)</option>
              <option value="safe">Safe (&ge;75% Attendance)</option>
              <option value="high">High Attendance (&ge;90%)</option>
            </select>
          </div>

          <div className="tchr-sort-select-wrap">
            <ArrowUpDown size={14} />
            <select
              aria-label="Sort students"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="tchr-filter-select"
            >
              <option value="rollAsc">Sort by: Roll No (Asc)</option>
              <option value="nameAsc">Sort by: Name (A-Z)</option>
              <option value="pctDesc">Sort by: Attendance (High-Low)</option>
              <option value="pctAsc">Sort by: Attendance (Low-High)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Student Attendance Table */}
      <div className="tchr-table-card-container">
        <div className="tchr-table-meta-bar">
          <span className="tchr-table-meta-text">
            Showing <strong>{sortedStudents.length}</strong> of <strong>{classStudents.length}</strong> in <strong>{selectedClass}</strong> • Real Emails: <strong>{classRealEmailCount}</strong> • Demo: <strong>{classDemoEmailCount}</strong> • Missing: <strong>{classMissingEmailCount}</strong> (All classes real: {totalWithEmailCount}, demo: {totalDemoEmailCount})
          </span>
          <span className="tchr-calc-note">
            Formula: Attendance % = (Present / Classes Held) &times; 100
          </span>
        </div>

        <div className="tchr-responsive-table-wrap">
          <table className="tchr-data-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: "90px" }}>Roll No.</th>
                <th scope="col">Student Name &amp; Email</th>
                <th scope="col" style={{ width: "110px", textAlign: "center" }}>Classes Held</th>
                <th scope="col" style={{ width: "95px", textAlign: "center" }}>Present</th>
                <th scope="col" style={{ width: "95px", textAlign: "center" }}>Absent</th>
                <th scope="col" style={{ width: "170px" }}>Attendance %</th>
                <th scope="col" style={{ width: "120px", textAlign: "center" }}>Standing</th>
                <th scope="col" style={{ width: "165px", textAlign: "center" }}>Roll Call ({rollCallDate || "Date"})</th>
                <th scope="col" style={{ width: "100px", textAlign: "center" }}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {sortedStudents.map((student) => {
                const held = student.attendance.total;
                const present = student.attendance.present;
                const absent = Math.max(0, held - present);
                const pct = calculateAttendancePercentage(present, held);
                const isShortage = pct < 75;
                const rollStatus = getStudentRollStatus(student.id);

                return (
                  <tr key={`${student.className}-${student.id}`} className={isShortage ? "row-warning" : ""}>
                    <td>
                      <span className="tchr-roll-badge">{student.rollNo}</span>
                    </td>

                    <td>
                      <div className="tchr-student-cell">
                        <div className="tchr-avatar-circle">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <span className="tchr-student-name">{student.name}</span>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              flexWrap: "wrap",
                              marginTop: "2px",
                              fontSize: "0.75rem",
                              color: "var(--text-secondary, #73686D)"
                            }}
                          >
                            {student.email && String(student.email).trim() ? (
                              <>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                  <Mail size={11} />
                                  <span>{student.email}</span>
                                </span>
                                {student.emailIsDemo && (
                                  <span
                                    title="Non-deliverable demo placeholder — replace with real email or configure DEMO_EMAIL_RECIPIENT"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      fontSize: "10px",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "9999px",
                                      background: "rgba(180, 83, 9, 0.14)",
                                      color: "#B45309"
                                    }}
                                  >
                                    Demo Placeholder
                                  </span>
                                )}
                              </>
                            ) : (
                              <span style={{ color: "#B45309", fontWeight: 600 }}>
                                Missing email
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <span className="tchr-stat-cell-num">{held}</span>
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <span className="tchr-stat-cell-num text-success font-bold">
                        {present}
                      </span>
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <span className={`tchr-stat-cell-num ${absent > 4 ? "text-danger" : ""}`}>
                        {absent}
                      </span>
                    </td>

                    <td>
                      <div className="tchr-pct-display-wrap">
                        <div className="tchr-pct-text-row">
                          <strong className={`tchr-pct-val ${isShortage ? "text-danger" : ""}`}>
                            {pct}%
                          </strong>
                          <span className="tchr-pct-sub">({present}/{held})</span>
                        </div>
                        <div className="tchr-mini-track">
                          <div
                            className={`tchr-mini-fill ${
                              pct >= 85
                                ? "fill-emerald"
                                : pct >= 75
                                ? "fill-amber"
                                : "fill-rose"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td style={{ textAlign: "center" }}>
                      {isShortage ? (
                        <span className="tchr-badge-danger" title="Below 75% university requirement">
                          <AlertTriangle size={11} /> Shortage
                        </span>
                      ) : (
                        <span className="tchr-badge-safe" title="Eligible for end-semester exams">
                          Safe ({pct}%)
                        </span>
                      )}
                    </td>

                    {/* Interactive Roll Call Present / Absent Buttons */}
                    <td style={{ textAlign: "center" }}>
                      <div className="tchr-toggle-actions-cell" role="group" aria-label={`Roll call for ${student.name}`}>
                        <button
                          type="button"
                          aria-pressed={rollStatus === "Present"}
                          onClick={() => handleSetStudentStatus(student.id, "Present")}
                          className={`tchr-btn-toggle-pres ${rollStatus === "Present" ? "is-selected" : ""}`}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          aria-pressed={rollStatus === "Absent"}
                          onClick={() => handleSetStudentStatus(student.id, "Absent")}
                          className={`tchr-btn-toggle-abs ${rollStatus === "Absent" ? "is-selected" : ""}`}
                        >
                          Absent
                        </button>
                      </div>
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <div className="tchr-toggle-actions-cell">
                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="tchr-btn-outline sm"
                          title="Edit student details, email or class"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveStudent(student)}
                          className="tchr-btn-toggle-abs"
                          title={`Remove from ${selectedClass}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {sortedStudents.length === 0 && (
                <tr>
                  <td colSpan={9} className="tchr-empty-table-cell">
                    <p>No students match your query in section {selectedClass}.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setFilterMode("all");
                      }}
                      className="tchr-btn-outline sm"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {studentModalMode && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(18, 12, 16, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1100,
            padding: "1rem"
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "30rem",
              background: "var(--bg-card, #FAF6F0)",
              color: "var(--text-primary, #241A1C)",
              borderRadius: "14px",
              border: "1px solid var(--border-color, #D6D0C8)",
              boxShadow: "0 20px 40px rgba(0,0,0,0.3)",
              overflow: "hidden"
            }}
          >
            <div
              style={{
                padding: "1rem 1.25rem",
                background: "#542D3A",
                color: "#FAF6F0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}
            >
              <strong>
                {studentModalMode === "add"
                  ? "Add Student to Attendance Register"
                  : `Edit Student: ${editingStudent?.name}`}
              </strong>
              <button
                type="button"
                onClick={() => setStudentModalMode(null)}
                style={{ background: "none", border: "none", color: "#FAF6F0", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitStudentModal}
              style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.9rem" }}
            >
              {formError && (
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: "8px",
                    background: "rgba(180, 35, 60, 0.12)",
                    border: "1px solid rgba(180, 35, 60, 0.4)",
                    fontSize: "12.5px",
                    fontWeight: 600
                  }}
                >
                  {formError}
                </div>
              )}

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="tchr-search-input"
                  style={{ width: "100%", paddingLeft: "12px" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                    Numeric Roll No {studentModalMode === "add" ? "(Auto if blank)" : "*"}
                  </label>
                  <input
                    type="number"
                    required={studentModalMode === "edit"}
                    value={formRollNo}
                    onChange={(e) => setFormRollNo(e.target.value)}
                    placeholder="e.g. 421"
                    className="tchr-search-input"
                    style={{ width: "100%", paddingLeft: "12px" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                    Class / Group *
                  </label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(e.target.value)}
                    className="tchr-filter-select"
                    style={{ width: "100%" }}
                  >
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  {studentModalMode === "edit" && editingStudent?.emailIsDemo
                    ? "Replace Demo Placeholder with Real Email (e.g. yourgmail@gmail.com)"
                    : "Student Email Address (leave blank if unavailable — marked missing)"}
                </label>
                <input
                  type="email"
                  value={formEmail}
                  disabled={
                    studentModalMode === "edit" &&
                    Boolean(editingStudent?.emailVerified && editingStudent?.email)
                  }
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="Enter real email (e.g. yourname@gmail.com) or leave blank"
                  className="tchr-search-input"
                  style={{ width: "100%", paddingLeft: "12px" }}
                />
                {studentModalMode === "edit" && editingStudent?.emailIsDemo && (
                  <span style={{ display: "block", fontSize: "11px", marginTop: "4px", color: "#B45309", fontWeight: 600 }}>
                    Current value is a non-deliverable demo placeholder. Replace with your real Gmail to receive direct test delivery.
                  </span>
                )}
                {studentModalMode === "edit" &&
                  editingStudent?.emailVerified &&
                  editingStudent?.email && (
                    <span style={{ display: "block", fontSize: "11px", marginTop: "4px", opacity: 0.8 }}>
                      Verified email is locked and cannot be overwritten.
                    </span>
                  )}
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Contact Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="tchr-search-input"
                  style={{ width: "100%", paddingLeft: "12px" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setStudentModalMode(null)}
                  className="tchr-btn-outline sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="tchr-btn-save-records"
                >
                  {formSaving ? "Saving..." : studentModalMode === "add" ? "Add Student" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Authorized Bulk Email Entry & CSV Import Modal */}
      {isCsvModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(18, 12, 16, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1100,
            padding: "1rem"
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "46rem",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "var(--bg-card, #FAF6F0)",
              color: "var(--text-primary, #241A1C)",
              borderRadius: "14px",
              border: "1px solid var(--border-color, #D6D0C8)",
              boxShadow: "0 20px 40px rgba(0,0,0,0.3)"
            }}
          >
            <div
              style={{
                padding: "1rem 1.25rem",
                background: "#542D3A",
                color: "#FAF6F0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}
            >
              <strong>Authorized Bulk Student Email Manager</strong>
              <button
                type="button"
                onClick={() => setIsCsvModalOpen(false)}
                style={{ background: "none", border: "none", color: "#FAF6F0", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div style={{ fontSize: "12.5px", lineHeight: 1.5 }}>
                Currently <strong>{totalWithEmailCount}</strong> of <strong>{students.length}</strong> Attendance Register students have valid emails; <strong>{totalMissingEmailCount}</strong> are missing emails.
                Matches strictly by <strong>roll number</strong>; verified emails remain locked.
              </div>

              {/* Mode Switcher: CSV/Excel Import vs Quick Batch Roster Grid */}
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => {
                    setBulkTab("csv");
                    setCsvImportError("");
                    setCsvImportResult(null);
                  }}
                  className={bulkTab === "csv" ? "tchr-btn-save-records" : "tchr-btn-outline sm"}
                >
                  CSV / Excel Paste Import
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBulkTab("batch");
                    setCsvImportError("");
                    setCsvImportResult(null);
                  }}
                  className={bulkTab === "batch" ? "tchr-btn-save-records" : "tchr-btn-outline sm"}
                >
                  Quick Batch Roster Entry
                </button>
              </div>

              {bulkTab === "csv" ? (
                <>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => handleDownloadMissingTemplate("class")}
                      className="tchr-btn-outline sm"
                      style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
                    >
                      <Download size={13} />
                      <span>Download {selectedClass} Missing-Email CSV ({classMissingEmailCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadMissingTemplate("all")}
                      className="tchr-btn-outline sm"
                      style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
                    >
                      <Download size={13} />
                      <span>Download All Missing Emails CSV ({totalMissingEmailCount})</span>
                    </button>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                      Upload CSV / TSV File (<code>roll_no,email</code> or filled template)
                    </label>
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt"
                      onChange={handleCsvFileUpload}
                      className="tchr-search-input"
                      style={{ width: "100%", padding: "8px 12px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                      Or Paste Directly from Excel / Google Sheets / CSV
                    </label>
                    <textarea
                      rows={5}
                      value={csvRawText}
                      onChange={(e) => {
                        setCsvRawText(e.target.value);
                        setCsvImportResult(null);
                      }}
                      placeholder={"roll_no,email\n101,arnav@gmail.com\n102,riya@gmail.com"}
                      className="tchr-search-input"
                      style={{ width: "100%", padding: "10px 12px", fontFamily: "monospace", fontSize: "12px" }}
                    />
                  </div>

                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={overwriteUnverified}
                      onChange={(e) => setOverwriteUnverified(e.target.checked)}
                    />
                    <span>
                      Allow updating existing unverified emails (verified emails remain locked)
                    </span>
                  </label>

                  {csvRawText.trim() && (
                    <div
                      style={{
                        padding: "10px 12px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color, #D6D0C8)",
                        fontSize: "12px"
                      }}
                    >
                      <div>
                        <strong>Preview:</strong> {parsedCsvPreview.validRows.length} matched row(s) •{" "}
                        {parsedCsvPreview.invalidRows.length} rejected row(s) •{" "}
                        {parsedCsvPreview.skippedBlankEmailCount} blank row(s) skipped
                      </div>

                      {parsedCsvPreview.invalidRows.length > 0 && (
                        <ul style={{ margin: "6px 0 0", paddingLeft: "18px", color: "#B4233C" }}>
                          {parsedCsvPreview.invalidRows.slice(0, 6).map((errRow) => (
                            <li key={`${errRow.line}-${errRow.roll_no}`}>
                              Line {errRow.line} (Roll {errRow.roll_no || "?"}): {errRow.reason}
                            </li>
                          ))}
                        </ul>
                      )}

                      {parsedCsvPreview.validRows.length > 0 && (
                        <div style={{ maxHeight: "150px", overflowY: "auto", marginTop: "8px" }}>
                          <table style={{ width: "100%", fontSize: "11.5px", borderCollapse: "collapse" }}>
                            <thead>
                              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border-color, #D6D0C8)" }}>
                                <th style={{ padding: "4px" }}>Roll</th>
                                <th style={{ padding: "4px" }}>Student</th>
                                <th style={{ padding: "4px" }}>Class</th>
                                <th style={{ padding: "4px" }}>New Email</th>
                                <th style={{ padding: "4px" }}>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {parsedCsvPreview.validRows.slice(0, 15).map((r) => (
                                <tr key={r.roll_no} style={{ borderBottom: "1px solid rgba(128,128,128,0.15)" }}>
                                  <td style={{ padding: "4px" }}>{r.roll_no}</td>
                                  <td style={{ padding: "4px" }}>{r.name || "—"}</td>
                                  <td style={{ padding: "4px" }}>{r.class_id || "—"}</td>
                                  <td style={{ padding: "4px" }}>{r.email}</td>
                                  <td style={{ padding: "4px" }}>
                                    {r.existingVerified
                                      ? "Verified (Locked)"
                                      : r.existingIsDemo
                                      ? "Replace Demo Placeholder"
                                      : r.existingEmail && !overwriteUnverified
                                      ? "Existing (Skipped)"
                                      : "Ready"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700 }}>Show:</span>
                    <button
                      type="button"
                      onClick={() => setBatchScope("class")}
                      className={batchScope === "class" ? "tchr-btn-save-records" : "tchr-btn-outline sm"}
                    >
                      {selectedClass} ({classStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatchScope("allMissing")}
                      className={batchScope === "allMissing" ? "tchr-btn-save-records" : "tchr-btn-outline sm"}
                    >
                      All Missing Emails ({totalMissingEmailCount})
                    </button>
                  </div>

                  <div
                    style={{
                      maxHeight: "260px",
                      overflowY: "auto",
                      border: "1px solid var(--border-color, #D6D0C8)",
                      borderRadius: "8px",
                      padding: "8px"
                    }}
                  >
                    {batchRosterList.length === 0 ? (
                      <div style={{ padding: "16px", textAlign: "center", fontSize: "12.5px", opacity: 0.8 }}>
                        All students in this view already have email addresses.
                      </div>
                    ) : (
                      batchRosterList.map((st) => (
                        <div
                          key={`${st.className}-${st.rollNo}`}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "64px 1fr 1.2fr",
                            gap: "8px",
                            alignItems: "center",
                            padding: "5px 4px",
                            borderBottom: "1px solid rgba(128,128,128,0.12)"
                          }}
                        >
                          <span className="tchr-roll-badge">{st.rollNo}</span>
                          <div style={{ fontSize: "12px" }}>
                            <strong>{st.name}</strong>
                            <div style={{ fontSize: "11px", opacity: 0.7 }}>{st.className}</div>
                          </div>
                          {st.emailVerified && st.email ? (
                            <div style={{ fontSize: "11.5px", color: "#1E6B38", fontWeight: 600 }}>
                              <Lock size={11} style={{ verticalAlign: "middle" }} /> {st.email} (Verified)
                            </div>
                          ) : (
                            <input
                              type="email"
                              value={batchEmailMap[st.rollNo] ?? st.email ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBatchEmailMap((prev) => ({ ...prev, [st.rollNo]: val }));
                              }}
                              placeholder="Enter real email..."
                              className="tchr-search-input"
                              style={{ padding: "5px 8px", fontSize: "12px", width: "100%" }}
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {csvImportError && (
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: "8px",
                    background: "rgba(180, 35, 60, 0.12)",
                    border: "1px solid rgba(180, 35, 60, 0.4)",
                    fontSize: "12.5px",
                    fontWeight: 600
                  }}
                >
                  {csvImportError}
                </div>
              )}

              {csvImportResult && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "8px",
                    background: "rgba(30, 107, 56, 0.12)",
                    border: "1px solid rgba(30, 107, 56, 0.35)",
                    fontSize: "12.5px",
                    fontWeight: 600
                  }}
                >
                  Import Summary: <strong>{csvImportResult.updatedCount}</strong> updated •{" "}
                  {csvImportResult.skippedVerifiedCount} verified skipped •{" "}
                  {csvImportResult.skippedExistingCount} existing skipped •{" "}
                  {csvImportResult.duplicateCount} duplicates •{" "}
                  {csvImportResult.invalidCount} invalid •{" "}
                  {csvImportResult.notFoundCount} roll not found
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  className="tchr-btn-outline sm"
                >
                  Close
                </button>
                {bulkTab === "csv" ? (
                  <button
                    type="button"
                    disabled={isImportingCsv || parsedCsvPreview.validRows.length === 0}
                    onClick={handleExecuteCsvImport}
                    className="tchr-btn-save-records"
                  >
                    {isImportingCsv
                      ? "Importing..."
                      : `Import ${parsedCsvPreview.validRows.length} Email(s)`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isImportingCsv || pendingBatchEntries.length === 0}
                    onClick={handleSaveBatchGrid}
                    className="tchr-btn-save-records"
                  >
                    {isImportingCsv
                      ? "Saving..."
                      : `Save ${pendingBatchEntries.length} Batch Email(s)`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
