import { useState, useEffect, useCallback } from "react";
import AttendanceNavbar from "./AttendanceNavbar";
import AttendanceOverview from "./AttendanceOverview";
import ClassAttendance from "./ClassAttendance";
import StudentAttendance from "./StudentAttendance";
import AttendanceCalendar from "./AttendanceCalendar";
import AttendanceStats from "./AttendanceStats";
import {
  classesList as fallbackClassesList,
  loadRollCallSessions,
  saveClassRollCallSession,
  getTeacherDashboardStats
} from "../../data/teacherDashboardData";
import {
  fetchClassesFromSupabase,
  fetchAttendanceRoster,
  syncStudentsAfterRollCall
} from "../../services/attendanceService";
import "./AttendanceManagement.css";

export default function AttendanceManagement() {
  const [activeTab, setActiveTab] = useState("overview");
  const [classNames, setClassNames] = useState(fallbackClassesList);
  const [selectedClass, setSelectedClass] = useState(fallbackClassesList[0]);

  const [students, setStudents] = useState([]);
  const [rollCallSessions, setRollCallSessions] = useState(() => loadRollCallSessions());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const refreshFromStore = useCallback(async () => {
    setLoadError(null);
    try {
      const [clsRows, rosterRows] = await Promise.all([
        fetchClassesFromSupabase(),
        fetchAttendanceRoster()
      ]);
      const names = clsRows.map((c) => c.id);
      if (names.length > 0) {
        setClassNames(names);
        setSelectedClass((prev) => (names.includes(prev) ? prev : names[0]));
      }
      setStudents(rosterRows);
      setRollCallSessions(loadRollCallSessions());
    } catch (err) {
      console.error("Failed to load Attendance Register:", err);
      setLoadError(err?.message || "Unable to load Attendance Register.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => refreshFromStore());
  }, [refreshFromStore]);

  // Listen to cross-component / cross-tab updates in teacher attendance & enrollment
  useEffect(() => {
    const handleSync = () => {
      refreshFromStore();
    };
    window.addEventListener("unisphere:roster-updated", handleSync);
    window.addEventListener("unisphere:student-enrolled", handleSync);
    window.addEventListener("unisphere:student-removed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("unisphere:roster-updated", handleSync);
      window.removeEventListener("unisphere:student-enrolled", handleSync);
      window.removeEventListener("unisphere:student-removed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [refreshFromStore]);

  const stats = getTeacherDashboardStats(students);

  // Save roll call attendance session for a specific class and date and keep unified student roster synced
  const handleSaveAttendance = (className, date, statusByStudentId) => {
    const result = saveClassRollCallSession(students, className, date, statusByStudentId);
    if (result.ok) {
      const synced = syncStudentsAfterRollCall(result.students);
      setStudents(synced);
      setRollCallSessions(result.sessions);
    }
    return result;
  };

  return (
    <div className="att-mgmt-page-root">
      <AttendanceNavbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        stats={stats}
      />

      <main className="att-mgmt-body">
        {loadError && (
          <div
            style={{
              padding: "12px 16px",
              marginBottom: "16px",
              borderRadius: "10px",
              background: "rgba(180, 35, 60, 0.12)",
              border: "1px solid rgba(180, 35, 60, 0.35)",
              color: "var(--text-primary, #241A1C)",
              fontSize: "13px",
              fontWeight: 600,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px"
            }}
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={refreshFromStore}
              className="tchr-btn-outline sm"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading && students.length === 0 ? (
          <div
            style={{
              padding: "40px",
              textAlign: "center",
              fontSize: "14px",
              color: "var(--text-secondary, #73686D)"
            }}
          >
            Loading Attendance Register...
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <AttendanceOverview
                students={students}
                stats={stats}
                onSelectClass={setSelectedClass}
                onTabChange={setActiveTab}
              />
            )}

            {activeTab === "classes" && (
              <ClassAttendance
                students={students}
                onSelectClass={setSelectedClass}
                onTabChange={setActiveTab}
              />
            )}

            {activeTab === "attendance" && (
              <StudentAttendance
                students={students}
                classes={classNames}
                selectedClass={selectedClass}
                rollCallSessions={rollCallSessions}
                onSelectClass={setSelectedClass}
                onSaveAttendance={handleSaveAttendance}
                onRefreshRoster={refreshFromStore}
              />
            )}

            {activeTab === "calendar" && (
              <AttendanceCalendar
                students={students}
                selectedClass={selectedClass}
                rollCallSessions={rollCallSessions}
                onSelectClass={setSelectedClass}
              />
            )}

            {activeTab === "statistics" && (
              <AttendanceStats
                students={students}
                onSelectClass={setSelectedClass}
                onTabChange={setActiveTab}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
