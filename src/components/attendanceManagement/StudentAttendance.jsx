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
  Info
} from "lucide-react";
import {
  teacherProfile,
  classesList,
  calculateAttendancePercentage,
  getStudentsByClass,
  getRollCallSessionKey
} from "../../data/teacherDashboardData";
import { useAuth } from "../../context/AuthContext";

export default function StudentAttendance({
  students,
  selectedClass,
  rollCallSessions = {},
  onSelectClass,
  onSaveAttendance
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

  // Get students for current selected class
  const classStudents = getStudentsByClass(students, selectedClass);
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

  // Filter students
  const filteredStudents = classStudents.filter((student) => {
    const query = searchQuery.toLowerCase().trim();
    const nameMatch = student.name.toLowerCase().includes(query);
    const rollMatch = student.rollNo.toString().includes(query);
    if (query && !nameMatch && !rollMatch) return false;

    const pct = calculateAttendancePercentage(student.attendance.present, student.attendance.total);
    if (filterMode === "shortage") return pct < 75;
    if (filterMode === "safe") return pct >= 75;
    if (filterMode === "high") return pct >= 90;

    return true;
  });

  // Sort students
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

  return (
    <div className="tchr-students-att-view">
      {/* Toast Notification */}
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
          <span className="tchr-sub-tag">Subject: {teacherProfile.subject} ({teacherProfile.subjectCode})</span>
          <h2 className="tchr-section-heading">Class Roll Call &amp; Student Attendance</h2>
          <p className="tchr-section-description">
            Managing student records for <strong>{teacherName}</strong> across active sections.
          </p>
        </div>

        {/* Section Tabs */}
        <div className="tchr-class-pills-bar">
          <span className="tchr-pills-label">Select Class:</span>
          <div className="tchr-pills-group">
            {classesList.map((cls) => {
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
          {/* Roll Call Date Picker */}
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

          {/* Quick Mark All Buttons */}
          <div className="tchr-quick-mark-actions">
            <span className="tchr-control-label">Batch Actions:</span>
            <div className="tchr-btn-group">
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
          {/* Search box */}
          <div className="tchr-search-input-wrap">
            <Search size={15} className="tchr-search-icon" />
            <input
              type="text"
              aria-label={`Search students in ${selectedClass}`}
              placeholder={`Search in ${selectedClass} by name or roll no...`}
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

          {/* Filter dropdown */}
          <div className="tchr-filter-select-wrap">
            <Filter size={14} />
            <select
              aria-label="Filter students by attendance standing"
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="tchr-filter-select"
            >
              <option value="all">All Students ({classStudents.length})</option>
              <option value="shortage">Shortage (&lt;75% Attendance)</option>
              <option value="safe">Safe (&ge;75% Attendance)</option>
              <option value="high">High Attendance (&ge;90%)</option>
            </select>
          </div>

          {/* Sort dropdown */}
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
            Showing <strong>{sortedStudents.length}</strong> of <strong>{classStudents.length}</strong> students in <strong>{selectedClass}</strong>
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
                <th scope="col">Student Name</th>
                <th scope="col" style={{ width: "120px", textAlign: "center" }}>Classes Held</th>
                <th scope="col" style={{ width: "110px", textAlign: "center" }}>Present</th>
                <th scope="col" style={{ width: "110px", textAlign: "center" }}>Absent</th>
                <th scope="col" style={{ width: "180px" }}>Attendance %</th>
                <th scope="col" style={{ width: "130px", textAlign: "center" }}>Standing</th>
                <th scope="col" style={{ width: "170px", textAlign: "center" }}>Roll Call ({rollCallDate || "Date"})</th>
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
                  <tr key={student.id} className={isShortage ? "row-warning" : ""}>
                    {/* Roll No */}
                    <td>
                      <span className="tchr-roll-badge">{student.rollNo}</span>
                    </td>

                    {/* Student Name */}
                    <td>
                      <div className="tchr-student-cell">
                        <div className="tchr-avatar-circle">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <span className="tchr-student-name">{student.name}</span>
                          <span className="tchr-student-section">{student.className} • Data Structures</span>
                        </div>
                      </div>
                    </td>

                    {/* Classes Held */}
                    <td style={{ textAlign: "center" }}>
                      <span className="tchr-stat-cell-num">{held}</span>
                    </td>

                    {/* Present */}
                    <td style={{ textAlign: "center" }}>
                      <span className="tchr-stat-cell-num text-success font-bold">
                        {present}
                      </span>
                    </td>

                    {/* Absent */}
                    <td style={{ textAlign: "center" }}>
                      <span className={`tchr-stat-cell-num ${absent > 4 ? "text-danger" : ""}`}>
                        {absent}
                      </span>
                    </td>

                    {/* Attendance % + Visual Progress Bar */}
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

                    {/* Status Badge */}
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
                  </tr>
                );
              })}

              {sortedStudents.length === 0 && (
                <tr>
                  <td colSpan={8} className="tchr-empty-table-cell">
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
    </div>
  );
}
