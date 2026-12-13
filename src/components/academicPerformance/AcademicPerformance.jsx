import { useState, useEffect, useCallback } from "react";
import PerformanceNavbar from "./PerformanceNavbar";
import PerformanceOverview from "./PerformanceOverview";
import ClassPerformance from "./ClassPerformance";
import StudentMarks from "./StudentMarks";
import PerformanceAnalysis from "./PerformanceAnalysis";
import PerformanceStats from "./PerformanceStats";
import {
  classesList as fallbackClassesList,
  getTeacherDashboardStats,
  validateStudentMarks
} from "../../data/teacherDashboardData";
import {
  fetchAttendanceRoster,
  persistStudentMarks
} from "../../services/attendanceService";
import "./AcademicPerformance.css";

export default function AcademicPerformance() {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedClass, setSelectedClass] = useState(fallbackClassesList[0]);

  const [students, setStudents] = useState([]);

  const loadRoster = useCallback(async () => {
    try {
      const roster = await fetchAttendanceRoster();
      setStudents(roster);
    } catch (err) {
      console.error("Unable to load Academic Performance roster:", err);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => loadRoster());
    const handleSync = () => loadRoster();
    window.addEventListener("unisphere:roster-updated", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("unisphere:roster-updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [loadRoster]);

  const stats = getTeacherDashboardStats(students);

  // Validate synchronously (required by StudentMarks) and persist to unified localStorage roster
  const handleUpdateMarks = (studentId, updatedMarks) => {
    const validation = validateStudentMarks(updatedMarks);
    if (!validation.isValid) {
      return { success: false, errors: validation.errors };
    }

    const targetStudent = students.find((st) => st.id === studentId);
    if (!targetStudent) {
      return { success: false, errors: { total: "Student record not found." } };
    }

    const mergedMarks = {
      ...targetStudent.marks,
      ...validation.parsed
    };

    setStudents((prev) =>
      prev.map((st) =>
        st.id === studentId
          ? {
              ...st,
              marks: {
                ...st.marks,
                ...validation.parsed
              }
            }
          : st
      )
    );

    persistStudentMarks({
      studentId: targetStudent.id,
      classId: targetStudent.classId || targetStudent.className,
      internal: mergedMarks.internal,
      midTerm: mergedMarks.midTerm,
      endTerm: mergedMarks.endTerm
    }).catch((err) => {
      console.error("Failed to save marks:", err);
      loadRoster();
    });

    return { success: true, parsed: validation.parsed };
  };

  return (
    <div className="perf-mgmt-page-root">
      {/* ================= TOP SUB-NAVBAR ================= */}
      <PerformanceNavbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        stats={stats}
      />

      {/* ================= TAB CONTENT ================= */}
      <main className="perf-mgmt-body">
        {activeTab === "overview" && (
          <PerformanceOverview
            students={students}
            stats={stats}
            onSelectClass={setSelectedClass}
            onTabChange={setActiveTab}
          />
        )}

        {activeTab === "classes" && (
          <ClassPerformance
            students={students}
            onSelectClass={setSelectedClass}
            onTabChange={setActiveTab}
          />
        )}

        {activeTab === "marks" && (
          <StudentMarks
            students={students}
            selectedClass={selectedClass}
            onSelectClass={setSelectedClass}
            onUpdateMarks={handleUpdateMarks}
          />
        )}

        {activeTab === "performance" && (
          <PerformanceAnalysis
            students={students}
            onSelectClass={setSelectedClass}
            onTabChange={setActiveTab}
          />
        )}

        {activeTab === "statistics" && (
          <PerformanceStats
            students={students}
            onSelectClass={setSelectedClass}
            onTabChange={setActiveTab}
          />
        )}
      </main>
    </div>
  );
}
