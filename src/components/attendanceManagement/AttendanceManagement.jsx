import { useState, useEffect } from "react";
import AttendanceNavbar from "./AttendanceNavbar";
import AttendanceOverview from "./AttendanceOverview";
import ClassAttendance from "./ClassAttendance";
import StudentAttendance from "./StudentAttendance";
import AttendanceCalendar from "./AttendanceCalendar";
import AttendanceStats from "./AttendanceStats";
import {
  classesList,
  loadStoredStudents,
  loadRollCallSessions,
  saveClassRollCallSession,
  getTeacherDashboardStats
} from "../../data/teacherDashboardData";
import "./AttendanceManagement.css";

export default function AttendanceManagement() {
  // Navigation tab state: "overview" | "classes" | "attendance" | "calendar" | "statistics"
  const [activeTab, setActiveTab] = useState("overview");

  // Selected class for student-level attendance or calendar: "CSE-A", "CSE-B", "CSE-C", "CSE-D"
  const [selectedClass, setSelectedClass] = useState(classesList[0]);

  // Students dataset and saved roll call sessions loaded from localStorage
  const [students, setStudents] = useState(() => loadStoredStudents());
  const [rollCallSessions, setRollCallSessions] = useState(() => loadRollCallSessions());

  // Listen to cross-component / cross-tab updates in teacher attendance & enrollment
  useEffect(() => {
    const handleSync = () => {
      setStudents(loadStoredStudents());
      setRollCallSessions(loadRollCallSessions());
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("unisphere:student-enrolled", handleSync);
    window.addEventListener("unisphere:student-removed", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("unisphere:student-enrolled", handleSync);
      window.removeEventListener("unisphere:student-removed", handleSync);
    };
  }, []);

  // Compute live dashboard stats
  const stats = getTeacherDashboardStats(students);

  // Save roll call attendance session for a specific class and date
  const handleSaveAttendance = (className, date, statusByStudentId) => {
    const result = saveClassRollCallSession(students, className, date, statusByStudentId);
    if (result.ok) {
      setStudents(result.students);
      setRollCallSessions(result.sessions);
    }
    return result;
  };

  return (
    <div className="att-mgmt-page-root">
      {/* ================= TOP SUB-NAVBAR ================= */}
      <AttendanceNavbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        stats={stats}
      />

      {/* ================= TAB CONTENT ================= */}
      <main className="att-mgmt-body">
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
            selectedClass={selectedClass}
            rollCallSessions={rollCallSessions}
            onSelectClass={setSelectedClass}
            onSaveAttendance={handleSaveAttendance}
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
      </main>
    </div>
  );
}
