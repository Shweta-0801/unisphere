import { teacherProfile } from "./teacherDashboardData";

export const ACADEMIC_EXAM_STORAGE_KEY = "unisphere_academic_exam_records_v1";

const DEMO_EXAMINATIONS = [
  { id: "eval-1", name: "Evaluation 1", type: "evaluation", evaluationNumber: 1, date: "2026-09-18", maximumMarks: 50 },
  { id: "eval-2", name: "Evaluation 2", type: "evaluation", evaluationNumber: 2, date: "2026-10-09", maximumMarks: 50 },
  { id: "eval-3", name: "Evaluation 3", type: "evaluation", evaluationNumber: 3, date: "2026-10-30", maximumMarks: 50 },
  { id: "midterm", name: "Mid-Term Examination", type: "midterm", evaluationNumber: null, date: "2026-11-14", maximumMarks: 100 },
  { id: "endterm", name: "End-Term Examination", type: "endterm", evaluationNumber: null, date: "2026-12-05", maximumMarks: 100 }
];

const round1 = (value) => Math.round(value * 10) / 10;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function createDemoRecords(students) {
  const adjustments = [4, -3, 6, -1, 3];

  return DEMO_EXAMINATIONS.flatMap((exam, examIndex) =>
    students.map((student, studentIndex) => {
      const legacy = student.marks || {};
      const basePercentage = clamp(
        (Number(legacy.internal) || 0) +
        (Number(legacy.midTerm) || 0) +
        (Number(legacy.endTerm) || 0),
        0,
        100
      );
      const studentVariation = ((studentIndex % 7) - 3) * 1.25;
      const percentage = clamp(basePercentage + adjustments[examIndex] + studentVariation, 0, 100);
      const attendance = student.attendance || {};
      const attendancePercentage = Number(attendance.total) > 0
        ? Number(attendance.present) / Number(attendance.total)
        : 1;

      // A few records intentionally demonstrate absent-result handling.
      const absent = examIndex === 1 && attendancePercentage < 0.62;
      const marksObtained = absent ? null : Math.round((percentage / 100) * exam.maximumMarks);

      return {
        id: `${exam.id}-student-${student.id}`,
        studentId: student.id,
        studentName: student.name,
        rollNo: student.rollNo,
        classId: student.className,
        className: student.className,
        subjectId: teacherProfile.subjectCode,
        subject: teacherProfile.subject,
        examinationId: exam.id,
        examinationName: exam.name,
        evaluationType: exam.type,
        evaluationNumber: exam.evaluationNumber,
        marksObtained,
        maximumMarks: exam.maximumMarks,
        examinationDate: exam.date,
        status: absent ? "absent" : "evaluated",
        resultStatus: "published",
        demo: true
      };
    })
  );
}

export function loadAcademicPerformanceData(students) {
  try {
    const saved = JSON.parse(localStorage.getItem(ACADEMIC_EXAM_STORAGE_KEY) || "null");

    if (saved && Array.isArray(saved.examinations) && Array.isArray(saved.records)) {
      // Migrate older demo data if it was generated for only part of the roster.
      const currentIds = new Set(students.map((student) => String(student.id)));
      const savedIds = new Set(saved.records.map((record) => String(record.studentId)));
      const demoNeedsRosterRefresh =
        (saved.source === "demo" || saved.source === "demo-derived-from-existing-marks") &&
        [...currentIds].some((id) => !savedIds.has(id));

      if (!demoNeedsRosterRefresh) return saved;
    }
  } catch (error) {
    console.warn("Unable to read saved academic examination data:", error);
  }

  const data = {
    examinations: DEMO_EXAMINATIONS.map((exam) => ({
      ...exam,
      subject: teacherProfile.subject,
      subjectId: teacherProfile.subjectCode,
      published: true,
      demo: true
    })),
    records: createDemoRecords(students),
    source: "demo-derived-from-existing-marks"
  };

  try {
    localStorage.setItem(ACADEMIC_EXAM_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("Unable to save demo examination data:", error);
  }

  return data;
}

export function saveAcademicPerformanceData(data) {
  localStorage.setItem(ACADEMIC_EXAM_STORAGE_KEY, JSON.stringify(data));
}

export function isPublishedEvaluated(record) {
  return Boolean(
    record &&
    record.status === "evaluated" &&
    record.resultStatus !== "unpublished" &&
    record.resultStatus !== "pending" &&
    Number.isFinite(Number(record.marksObtained)) &&
    Number(record.maximumMarks) > 0
  );
}

export function percentageOf(record) {
  if (!isPublishedEvaluated(record)) return null;
  return round1((Number(record.marksObtained) / Number(record.maximumMarks)) * 100);
}

export function gradeOf(percentage) {
  if (percentage === null || percentage === undefined || !Number.isFinite(Number(percentage))) return "—";
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
}

export function recordsForExam(records, examinationId) {
  return records.filter((record) =>
    record.examinationId === examinationId && isPublishedEvaluated(record)
  );
}

export function examMetrics(exam, records) {
  const valid = recordsForExam(records, exam.id);
  const marks = valid.map((record) => Number(record.marksObtained));
  const average = marks.length
    ? round1(marks.reduce((sum, mark) => sum + mark, 0) / marks.length)
    : 0;
  const passed = valid.filter((record) => percentageOf(record) >= 50).length;

  return {
    totalStudents: valid.length,
    averageMarks: average,
    averagePercentage: exam.maximumMarks ? round1((average / exam.maximumMarks) * 100) : 0,
    highest: marks.length ? Math.max(...marks) : 0,
    lowest: marks.length ? Math.min(...marks) : 0,
    passCount: passed,
    failCount: valid.length - passed,
    passPercentage: valid.length ? round1((passed / valid.length) * 100) : 0,
    failPercentage: valid.length ? round1(((valid.length - passed) / valid.length) * 100) : 0
  };
}

// Weighted overall percentage: sum of obtained marks / sum of maximum marks.
export function overallStudentMetrics(examinations, records, studentId) {
  const included = examinations
    .filter((exam) => exam.published !== false)
    .map((exam) => {
      const record = records.find((item) =>
        String(item.studentId) === String(studentId) &&
        item.examinationId === exam.id &&
        isPublishedEvaluated(item)
      );
      return record ? { exam, record } : null;
    })
    .filter(Boolean);

  const obtained = included.reduce((sum, item) => sum + Number(item.record.marksObtained), 0);
  const maximum = included.reduce((sum, item) => sum + Number(item.record.maximumMarks), 0);
  const percentage = maximum ? round1((obtained / maximum) * 100) : null;

  return {
    obtained,
    maximum,
    percentage,
    grade: gradeOf(percentage),
    examinationsCounted: included.length
  };
}

export function classExamPercentage(exam, records, className) {
  const valid = recordsForExam(records, exam.id).filter(
    (record) => record.className === className
  );
  if (!valid.length) return null;

  const obtained = valid.reduce((sum, record) => sum + Number(record.marksObtained), 0);
  const maximum = valid.reduce((sum, record) => sum + Number(record.maximumMarks), 0);
  return maximum ? round1((obtained / maximum) * 100) : null;
}
