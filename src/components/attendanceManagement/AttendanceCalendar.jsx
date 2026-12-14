import { useState, useRef, useEffect } from "react";
import {
  Calendar as CalendarIcon,
  BookOpen,
  CheckCircle2,
  Plus,
  Check
} from "lucide-react";
import {
  teacherProfile,
  classesList,
  syllabusLectures,
  getClassMetrics
} from "../../data/teacherDashboardData";
import { loadFromStorage, saveToStorage } from "../../utils/storage";
import { useAuth } from "../../context/AuthContext";

const CUSTOM_LECTURES_KEY = "unisphere_faculty_custom_lectures_v1";

export default function AttendanceCalendar({
  students,
  selectedClass,
  rollCallSessions = {},
  onSelectClass
}) {
  const { user } = useAuth();
  const teacherName = user?.name || teacherProfile.name;
  const [filterMonth, setFilterMonth] = useState("all"); // "all" | "sep" | "oct" | "rollcalls"
  const [newTopic, setNewTopic] = useState("");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [customLectures, setCustomLectures] = useState(() =>
    loadFromStorage(CUSTOM_LECTURES_KEY, [])
  );
  const [feedback, setFeedback] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showAddModal) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [showAddModal]);

  const metrics = getClassMetrics(students, selectedClass);
  const enrolledCount = metrics.totalStudents || 20;

  // Saved roll call sessions for this section
  const savedRollCalls = Object.values(rollCallSessions)
    .filter((sess) => sess && sess.className === selectedClass)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
    .map((sess) => ({
      id: `rc-${sess.id}`,
      date: sess.date,
      topic: `Recorded Roll Call (${sess.date})`,
      presentCount: sess.presentCount,
      totalEnrolled: sess.totalStudents || enrolledCount,
      turnoutPct: sess.totalStudents
        ? Number(((sess.presentCount / sess.totalStudents) * 100).toFixed(1))
        : 0,
      status: "Roll Call Saved",
      isRollCall: true
    }));

  // Combine baseline 18 syllabus lectures, persisted custom lectures, and saved roll call sessions
  const allLectures = [
    ...syllabusLectures.map((lec, idx) => {
      const basePresent = selectedClass === "CSE-C" ? 18 : selectedClass === "CSE-A" ? 17 : 16;
      const variation = idx % 3 === 0 ? 1 : idx % 2 === 0 ? 0 : -1;
      const presentCount = Math.min(enrolledCount, Math.max(0, basePresent + variation));
      const turnoutPct = enrolledCount > 0 ? Number(((presentCount / enrolledCount) * 100).toFixed(1)) : 0;

      return {
        ...lec,
        presentCount,
        totalEnrolled: enrolledCount,
        turnoutPct,
        status: "Conducted"
      };
    }),
    ...customLectures.filter((lec) => lec.className === selectedClass),
    ...savedRollCalls
  ];

  const sepCount = allLectures.filter((lec) => lec.date?.includes("-09-")).length;
  const octCount = allLectures.filter((lec) => lec.date?.includes("-10-")).length;

  // Filter lectures
  const filteredLectures = allLectures.filter((lec) => {
    if (filterMonth === "sep") return lec.date?.includes("-09-");
    if (filterMonth === "oct") return lec.date?.includes("-10-");
    if (filterMonth === "rollcalls") return Boolean(lec.isRollCall);
    return true;
  });

  // Handle adding new lecture
  const handleAddLecture = (e) => {
    e.preventDefault();
    if (!newTopic.trim()) return;

    const newLec = {
      id: `custom-${Date.now()}`,
      date: newDate,
      topic: newTopic.trim(),
      presentCount: Math.round((metrics.avgAttendance / 100) * enrolledCount),
      totalEnrolled: enrolledCount,
      turnoutPct: metrics.avgAttendance,
      status: "Conducted",
      className: selectedClass
    };

    const nextLectures = [...customLectures, newLec];
    const savedOk = saveToStorage(CUSTOM_LECTURES_KEY, nextLectures);
    if (!savedOk) {
      setFeedback({ text: "Could not save lecture to browser storage.", isError: true });
      setTimeout(() => setFeedback(null), 3500);
      return;
    }

    setCustomLectures(nextLectures);
    setNewTopic("");
    setShowAddModal(false);
    setFeedback({ text: `Lecture successfully recorded for ${selectedClass}!`, isError: false });
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="tchr-calendar-view">
      {/* Feedback Alert */}
      {feedback && (
        <div role={feedback.isError ? "alert" : "status"} className="tchr-alert-toast">
          <CheckCircle2 size={16} className="text-success" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Header with Section Selection */}
      <div className="tchr-section-header-box">
        <div className="tchr-header-left">
          <span className="tchr-sub-tag">
            {allLectures.length} Total Logs ({metrics.lecturesHeld} Held in Register) • Fall Term 2026
          </span>
          <h2 className="tchr-section-heading">Course Calendar &amp; Lecture History</h2>
          <p className="tchr-section-description">
            Lecture logs and saved roll calls for <strong>{teacherName}</strong> teaching{" "}
            <strong>{teacherProfile.subject}</strong> ({teacherProfile.subjectCode}).
          </p>
        </div>

        {/* Section Tabs */}
        <div className="tchr-class-pills-bar">
          <span className="tchr-pills-label">View Class:</span>
          <div className="tchr-pills-group">
            {classesList.map((cls) => {
              const clsMetrics = getClassMetrics(students, cls);
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => onSelectClass(cls)}
                  className={`tchr-class-pill-btn ${selectedClass === cls ? "active" : ""}`}
                >
                  <span>{cls}</span>
                  <span className="tchr-pill-count">{clsMetrics.lecturesHeld} Lec</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary Banner for selected class */}
      <div className="tchr-cal-summary-card">
        <div className="tchr-cal-meta-left">
          <div className="tchr-cal-icon-box">
            <CalendarIcon size={24} />
          </div>
          <div>
            <h3 className="tchr-cal-title">Section {selectedClass} • Lecture Attendance Log</h3>
            <p className="tchr-cal-subtitle">
              {metrics.lecturesHeld} lectures recorded in attendance register ({savedRollCalls.length} saved roll call{savedRollCalls.length === 1 ? "" : "s"}).
            </p>
          </div>
        </div>

        <div className="tchr-cal-meta-right">
          <div className="tchr-cal-stat-chip">
            <span className="chip-label">Register Total</span>
            <strong className="chip-val">{metrics.lecturesHeld} Classes</strong>
          </div>
          <div className="tchr-cal-stat-chip">
            <span className="chip-label">Class Average Turnout</span>
            <strong className="chip-val text-success">{metrics.avgAttendance}%</strong>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="tchr-btn-primary sm"
          >
            <Plus size={14} />
            <span>Conduct New Lecture</span>
          </button>
        </div>
      </div>

      {/* Filter Month */}
      <div className="tchr-cal-filters-bar">
        <span className="tchr-cal-filter-lbl">Filter Logs:</span>
        <div className="tchr-cal-tabs">
          <button
            type="button"
            onClick={() => setFilterMonth("all")}
            className={`tchr-cal-tab-btn ${filterMonth === "all" ? "active" : ""}`}
          >
            All Logs ({allLectures.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMonth("sep")}
            className={`tchr-cal-tab-btn ${filterMonth === "sep" ? "active" : ""}`}
          >
            September 2026 ({sepCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMonth("oct")}
            className={`tchr-cal-tab-btn ${filterMonth === "oct" ? "active" : ""}`}
          >
            October 2026 ({octCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMonth("rollcalls")}
            className={`tchr-cal-tab-btn ${filterMonth === "rollcalls" ? "active" : ""}`}
          >
            Saved Roll Calls ({savedRollCalls.length})
          </button>
        </div>
      </div>

      {/* Lecture List Table */}
      <div className="tchr-table-card-container">
        <div className="tchr-responsive-table-wrap">
          <table className="tchr-data-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: "90px" }}>Lec #</th>
                <th scope="col" style={{ width: "130px" }}>Date</th>
                <th scope="col">Syllabus Topic / Roll Call</th>
                <th scope="col" style={{ width: "160px", textAlign: "center" }}>Students Present</th>
                <th scope="col" style={{ width: "160px" }}>Turnout %</th>
                <th scope="col" style={{ width: "140px", textAlign: "center" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredLectures.map((lec, idx) => (
                <tr key={lec.id || idx}>
                  <td>
                    <span className="tchr-lec-badge">L-{idx + 1}</span>
                  </td>
                  <td>
                    <span className="tchr-cell-date">{lec.date}</span>
                  </td>
                  <td>
                    <div className="tchr-topic-cell">
                      <BookOpen size={14} className="tchr-topic-icon" />
                      <span className="tchr-topic-text">{lec.topic}</span>
                    </div>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <span className="tchr-stat-cell-num">
                      <strong>{lec.presentCount}</strong> / {lec.totalEnrolled}
                    </span>
                  </td>
                  <td>
                    <div className="tchr-pct-display-wrap">
                      <div className="tchr-pct-text-row">
                        <strong className="tchr-pct-val">{lec.turnoutPct}%</strong>
                      </div>
                      <div className="tchr-mini-track">
                        <div
                          className={`tchr-mini-fill ${
                            lec.turnoutPct >= 85 ? "fill-emerald" : "fill-amber"
                          }`}
                          style={{ width: `${lec.turnoutPct}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <span className="tchr-pill-safe">
                      <Check size={11} /> {lec.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredLectures.length === 0 && (
                <tr>
                  <td colSpan={6} className="tchr-empty-table-cell">
                    No lecture logs match this filter for {selectedClass}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Native <dialog> modal to add extra lecture */}
      <dialog
        ref={dialogRef}
        className="tchr-native-dialog"
        aria-labelledby="add-lecture-dialog-title"
        onClose={() => setShowAddModal(false)}
      >
        <div className="tchr-modal-card">
          <div className="tchr-modal-header">
            <h1 id="add-lecture-dialog-title" className="tchr-modal-title">
              Record / Conduct New Lecture
            </h1>
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => setShowAddModal(false)}
              className="tchr-modal-close-btn"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleAddLecture} className="tchr-modal-form">
            <div className="tchr-form-group">
              <label htmlFor="lec-section">Target Section</label>
              <input
                id="lec-section"
                type="text"
                value={selectedClass}
                readOnly
                className="tchr-form-input disabled"
              />
            </div>

            <div className="tchr-form-group">
              <label htmlFor="lec-subject">Subject</label>
              <input
                id="lec-subject"
                type="text"
                value={`${teacherProfile.subject} (${teacherProfile.subjectCode})`}
                readOnly
                className="tchr-form-input disabled"
              />
            </div>

            <div className="tchr-form-group">
              <label htmlFor="lec-date">Lecture Date</label>
              <input
                id="lec-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="tchr-form-input"
                required
              />
            </div>

            <div className="tchr-form-group">
              <label htmlFor="lec-topic">Syllabus Topic / Description</label>
              <input
                id="lec-topic"
                type="text"
                placeholder="e.g. Radix Sort & Counting Sort Analysis"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                className="tchr-form-input"
                required
              />
            </div>

            <div className="tchr-modal-actions">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="tchr-btn-outline"
              >
                Cancel
              </button>
              <button type="submit" className="tchr-btn-primary">
                Confirm &amp; Record Lecture
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
