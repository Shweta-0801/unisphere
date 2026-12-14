import { useState, useEffect, useCallback, useMemo } from "react";

import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Search,
  Users
} from "lucide-react";

import PerformanceNavbar from "./PerformanceNavbar";
import PerformanceOverview from "./PerformanceOverview";
import ClassPerformance from "./ClassPerformance";
import StudentMarks from "./StudentMarks";
import PerformanceAnalysis from "./PerformanceAnalysis";
import PerformanceStats from "./PerformanceStats";

import {
  classesList as fallbackClassesList,
  getTeacherDashboardStats,
  validateStudentMarks,
  initialStudents,
  loadStoredStudents,
  teacherProfile
} from "../../data/teacherDashboardData";
import {
  fetchAttendanceRoster,
  persistStudentMarks
} from "../../services/attendanceService";
import "./AcademicPerformance.css";
import "./EvaluationAnalytics.css";

const dateLabel = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
  day: "2-digit", month: "short", year: "numeric"
});
const pctLabel = (value) => value === null || value === undefined ? "—" : `${value}%`;

function getClassNames(students) {
  return [...new Set(students.map((student) => student.className).filter(Boolean))].sort();
}

function Selector({ label, value, onChange, options }) {
  return <label className="ea-selector">
    <span>{label}</span>
    <select value={value} onChange={onChange}>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}

function StatCard({ label, value, note }) {
  return <article className="ea-stat-card">
    <span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}
  </article>;
}

function Panel({ title, subtitle, action, children }) {
  return <section className="ea-panel">
    <header className="ea-panel-heading">
      <div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>
      {action}
    </header>
    {children}
  </section>;
}

function EvaluationOverview({ exams, records, selectedExam, setSelectedExam }) {
  const exam = exams.find((item) => item.id === selectedExam) || exams[0];
  if (!exam) return <div className="ea-empty">No examination records are available.</div>;

  const metrics = examMetrics(exam, records);
  const valid = recordsForExam(records, exam.id);
  const grades = ["A+", "A", "B", "C", "D", "F"];

  return <>
    <div className="ea-toolbar">
      <Selector label="Select examination" value={exam.id}
        onChange={(event) => setSelectedExam(event.target.value)}
        options={exams.map((item) => ({ value: item.id, label: item.name }))}/>
      <span className="ea-demo-note">Development demo records · no live university exam integration</span>
    </div>

    <section className="ea-exam-banner">
      <div>
        <span>{exam.type === "evaluation" ? `Evaluation ${exam.evaluationNumber}` : exam.name}</span>
        <h2>{exam.name}</h2>
        <p>{exam.subject} · {exam.subjectId} · {dateLabel(exam.date)}</p>
      </div>
      <div className="ea-maximum"><strong>{exam.maximumMarks}</strong><small>Maximum marks</small></div>
    </section>

    <div className="ea-stat-grid">
      <StatCard label="Students evaluated" value={metrics.totalStudents}/>
      <StatCard label="Average marks" value={`${metrics.averageMarks}/${exam.maximumMarks}`} note={pctLabel(metrics.averagePercentage)}/>
      <StatCard label="Highest marks" value={metrics.highest}/>
      <StatCard label="Lowest marks" value={metrics.lowest}/>
      <StatCard label="Pass percentage" value={pctLabel(metrics.passPercentage)}/>
      <StatCard label="Fail percentage" value={pctLabel(metrics.failPercentage)}/>
    </div>

    <Panel title="Grade distribution" subtitle="Published, evaluated records only · pass threshold 50%">
      <div className="ea-grade-grid">{grades.map((grade) => {
        const count = valid.filter((record) => gradeOf(percentageOf(record)) === grade).length;
        return <div className="ea-grade-card" key={grade}>
          <span className={`ea-grade ea-grade-${grade.replace("+", "plus")}`}>{grade}</span>
          <strong>{count}</strong><small>{valid.length ? Math.round(count / valid.length * 100) : 0}%</small>
        </div>;
      })}</div>
    </Panel>

    <Panel title="Overall evaluation performance" subtitle={`Cohort average for ${exam.name}`}>
      <div className="ea-progress"><i style={{ width: `${metrics.averagePercentage}%` }}/></div>
      <div className="ea-progress-caption"><strong>{metrics.averagePercentage}% cohort average</strong>
        <span>{metrics.passCount} passed · {metrics.failCount} failed</span></div>
    </Panel>
  </>;
}

function ClassDistribution({ exams, records, classNames }) {
  const [examId, setExamId] = useState(exams[0]?.id || "");
  const [compare, setCompare] = useState(false);
  const selected = exams.find((exam) => exam.id === examId) || exams[0];
  const columns = compare ? exams : selected ? [selected] : [];

  return <>
    <div className="ea-toolbar">
      <Selector label="Select examination" value={examId}
        onChange={(event) => setExamId(event.target.value)}
        options={exams.map((exam) => ({ value: exam.id, label: exam.name }))}/>
      <label className="ea-checkbox"><input type="checkbox" checked={compare}
        onChange={(event) => setCompare(event.target.checked)}/> Compare all examinations</label>
    </div>
    <Panel title={compare ? "Class comparison across examinations" : `${selected?.name || "Class"} distribution`}
      subtitle="Every class in the current student roster is included. Absent and unpublished results are excluded.">
      <div className="ea-table-wrap"><table><thead><tr><th>Class</th>
        {columns.map((exam) => <th key={exam.id}>{exam.name} (%)</th>)}</tr></thead>
        <tbody>{classNames.map((className) => <tr key={className}><td><strong>{className}</strong></td>
          {columns.map((exam) => {
            const value = classExamPercentage(exam, records, className);
            return <td key={exam.id}><strong>{pctLabel(value)}</strong>
              {value !== null && <div className="ea-mini-progress"><i style={{ width: `${value}%` }}/></div>}
            </td>;
          })}</tr>)}
          {!classNames.length && <tr><td colSpan={columns.length + 1}>No classes found in the student data.</td></tr>}
        </tbody>
      </table></div>
    </Panel>
  </>;
}

function StudentScoreboard({ students, exams, records, classNames }) {
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");

  const visibleStudents = useMemo(() => students.filter((student) =>
    (classFilter === "all" || student.className === classFilter) &&
    `${student.name} ${student.rollNo}`.toLowerCase().includes(query.toLowerCase())
  ).sort((a, b) => Number(a.rollNo) - Number(b.rollNo)), [students, classFilter, query]);

  const latestExam = exams[exams.length - 1];
  const visibleExams = examFilter === "all" ? exams : exams.filter((exam) => exam.id === examFilter);

  return <>
    <div className="ea-toolbar ea-toolbar-wrap">
      <label className="ea-search"><Search size={16}/>
        <input value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Search student name or roll number"/></label>
      <Selector label="Filter examination" value={examFilter}
        onChange={(event) => setExamFilter(event.target.value)}
        options={[{ value: "all", label: "All examinations" }, ...exams.map((exam) => ({ value: exam.id, label: exam.name }))]}/>
      <Selector label="Class" value={classFilter}
        onChange={(event) => setClassFilter(event.target.value)}
        options={[{ value: "all", label: "All classes" }, ...classNames.map((name) => ({ value: name, label: name }))]}/>
    </div>

    <Panel title="Student examination scoreboard"
      subtitle="Examination marks remain separate. The overall column is weighted across available published examinations."
      action={<span className="ea-latest">Latest: {latestExam?.name || "—"}</span>}>
      <div className="ea-table-wrap"><table className="ea-score-table">
        <thead><tr><th>Student</th>{visibleExams.map((exam) => <th key={exam.id}
          className={exam.id === latestExam?.id ? "ea-latest-column" : ""}>{exam.name}<small>/{exam.maximumMarks}</small></th>)}
          {examFilter === "all" && <th>Overall performance</th>}
        </tr></thead>
        <tbody>{visibleStudents.map((student) => {
          const resultCells = visibleExams.map((exam) => records.find((record) =>
            String(record.studentId) === String(student.id) && record.examinationId === exam.id
          ));
          const overall = overallStudentMetrics(exams, records, student.id);
          const evaluated = exams.map((exam) => {
            const record = records.find((item) => String(item.studentId) === String(student.id) && item.examinationId === exam.id);
            return percentageOf(record);
          }).filter((value) => value !== null);
          const trend = evaluated.length > 1 ? evaluated[evaluated.length - 1] - evaluated[evaluated.length - 2] : null;

          return <tr key={student.id}>
            <td><strong>{student.name}</strong><small>#{student.rollNo} · {student.className}</small></td>
            {resultCells.map((record, index) => {
              const percentage = percentageOf(record);
              return <td key={visibleExams[index].id}
                className={visibleExams[index].id === latestExam?.id ? "ea-latest-column" : ""}>
                {percentage === null ? <span className="ea-muted">{record?.status || "pending"}</span> :
                  <><strong>{record.marksObtained}/{record.maximumMarks}</strong>
                    <small>{percentage}% · {gradeOf(percentage)}</small></>}
              </td>;
            })}
            {examFilter === "all" && <td><strong>{overall.obtained}/{overall.maximum}</strong>
              <small>{pctLabel(overall.percentage)} · Grade {overall.grade}</small>
              <small className={trend > 0 ? "ea-up" : trend < 0 ? "ea-down" : ""}>
                {trend === null ? "Trend unavailable" : `${trend > 0 ? "+" : ""}${trend.toFixed(1)} pp vs previous`}
              </small></td>}
          </tr>;
        })}
        {!visibleStudents.length && <tr><td colSpan={visibleExams.length + (examFilter === "all" ? 2 : 1)} className="ea-empty">No students match this filter.</td></tr>}
        </tbody></table></div>
      <p className="ea-footnote">The selected examination filter shows only that exam's marks. Absent, pending, missing and unpublished marks are not converted to zero.</p>
    </Panel>
  </>;
}

function GradeAnalysis({ exams, records }) {
  const [examId, setExamId] = useState(exams[0]?.id || "");
  const [compare, setCompare] = useState(false);
  const selected = exams.find((exam) => exam.id === examId) || exams[0];
  const columns = compare ? exams : selected ? [selected] : [];
  const grades = ["A+", "A", "B", "C", "D", "F"];

  return <>
    <div className="ea-toolbar">
      <Selector label="Select examination" value={examId}
        onChange={(event) => setExamId(event.target.value)}
        options={exams.map((exam) => ({ value: exam.id, label: exam.name }))}/>
      <label className="ea-checkbox"><input type="checkbox" checked={compare}
        onChange={(event) => setCompare(event.target.checked)}/> Compare grade distribution</label>
    </div>
    <Panel title={compare ? "Grade distribution comparison" : `${selected?.name || "Examination"} grade analysis`}
      subtitle="Grades are calculated from percentage of each examination's maximum marks.">
      <div className="ea-table-wrap"><table><thead><tr><th>Grade</th>
        {columns.map((exam) => <th key={exam.id}>{exam.name}</th>)}</tr></thead>
        <tbody>{grades.map((grade) => <tr key={grade}>
          <td><span className={`ea-grade ea-grade-${grade.replace("+", "plus")}`}>{grade}</span></td>
          {columns.map((exam) => {
            const valid = recordsForExam(records, exam.id);
            const count = valid.filter((record) => gradeOf(percentageOf(record)) === grade).length;
            return <td key={exam.id}>{count} students <small>({valid.length ? Math.round(count / valid.length * 100) : 0}%)</small></td>;
          })}
        </tr>)}</tbody></table></div>
    </Panel>
  </>;
}

function OverallPerformance({ students, exams, records }) {
  const rows = students.map((student) => ({
    student,
    result: overallStudentMetrics(exams, records, student.id)
  })).filter((item) => item.result.maximum > 0)
    .sort((a, b) => b.result.percentage - a.result.percentage);

  const combinedObtained = rows.reduce((sum, row) => sum + row.result.obtained, 0);
  const combinedMaximum = rows.reduce((sum, row) => sum + row.result.maximum, 0);
  const combinedPercentage = combinedMaximum
    ? Math.round(combinedObtained / combinedMaximum * 1000) / 10
    : 0;
  const averageStudentPercentage = rows.length
    ? Math.round(rows.reduce((sum, row) => sum + row.result.percentage, 0) / rows.length * 10) / 10
    : 0;

  return <>
    <div className="ea-stat-grid">
      <StatCard label="Combined weighted performance" value={`${combinedPercentage}%`} note="Combined obtained ÷ combined maximum"/>
      <StatCard label="Average student percentage" value={`${averageStudentPercentage}%`} note="Mean of individual weighted percentages"/>
      <StatCard label="Students with results" value={rows.length}/>
      <StatCard label="Examinations included" value={exams.length}/>
    </div>
    <Panel title="Overall academic performance"
      subtitle="Overall marks combine all published examinations. This is not an individual examination result.">
      <div className="ea-table-wrap"><table><thead><tr><th>Student</th><th>Obtained</th><th>Maximum</th><th>Overall %</th><th>Grade</th><th>Exams counted</th></tr></thead>
        <tbody>{rows.map(({ student, result }) => <tr key={student.id}>
          <td><strong>{student.name}</strong><small>{student.className} · #{student.rollNo}</small></td>
          <td>{result.obtained}</td><td>{result.maximum}</td><td><strong>{result.percentage}%</strong></td>
          <td><span className={`ea-grade ea-grade-${result.grade.replace("+", "plus")}`}>{result.grade}</span></td>
          <td>{result.examinationsCounted}</td>
        </tr>)}</tbody></table></div>
    </Panel>
  </>;
}

function PerformanceTrends({ students, exams, records, classNames }) {
  const [mode, setMode] = useState("student");
  const [studentId, setStudentId] = useState(String(students[0]?.id || ""));
  const [className, setClassName] = useState(classNames[0] || "");

  const points = exams.map((exam) => {
    const valid = recordsForExam(records, exam.id).filter((record) =>
      mode === "student"
        ? String(record.studentId) === studentId
        : record.className === className
    );
    const obtained = valid.reduce((sum, record) => sum + Number(record.marksObtained), 0);
    const maximum = valid.reduce((sum, record) => sum + Number(record.maximumMarks), 0);
    return maximum ? {
      id: exam.id, label: exam.name, date: exam.date,
      value: Math.round(obtained / maximum * 1000) / 10,
      marks: obtained, maximum
    } : null;
  }).filter(Boolean);

  const width = Math.max(620, points.length * 150);
  const height = 300, left = 48, right = 25, top = 22, bottom = 68;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const coordinates = points.map((point, index) => ({
    ...point,
    x: left + (points.length < 2 ? plotWidth / 2 : index * plotWidth / (points.length - 1)),
    y: top + plotHeight - point.value / 100 * plotHeight
  }));
  const path = coordinates.map((point, index) =>
    `${index ? "L" : "M"} ${point.x} ${point.y}`
  ).join(" ");

  return <>
    <div className="ea-toolbar">
      <Selector label="Trend view" value={mode} onChange={(event) => setMode(event.target.value)}
        options={[{ value: "student", label: "Individual student" }, { value: "class", label: "Class average" }]}/>
      {mode === "student"
        ? <Selector label="Student" value={studentId} onChange={(event) => setStudentId(event.target.value)}
            options={students.map((student) => ({ value: String(student.id), label: `${student.name} · ${student.className}` }))}/>
        : <Selector label="Class" value={className} onChange={(event) => setClassName(event.target.value)}
            options={classNames.map((name) => ({ value: name, label: name }))}/>}
    </div>
    <Panel title={mode === "student" ? "Individual student performance trend" : `${className} average trend`}
      subtitle="The chart is ordered by actual examination dates. Hover over points for marks and percentage.">
      {coordinates.length ? <div className="ea-chart-scroll"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Performance trend">
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = top + plotHeight - tick / 100 * plotHeight;
          return <g key={tick}><line x1={left} y1={y} x2={width - right} y2={y} className="ea-grid-line"/>
            <text x={left - 9} y={y + 4} textAnchor="end" className="ea-axis-label">{tick}%</text></g>;
        })}
        <path d={path} className="ea-line"/>
        {coordinates.map((point, index) => {
          const previous = coordinates[index - 1];
          const direction = !previous ? "flat" : point.value > previous.value ? "up" : point.value < previous.value ? "down" : "flat";
          return <g key={point.id}><circle cx={point.x} cy={point.y} r="7" className={`ea-point ea-point-${direction}`}>
            <title>{point.label} · {dateLabel(point.date)} · {point.marks}/{point.maximum} · {point.value}%</title>
          </circle><text x={point.x} y={height - 35} textAnchor="middle" className="ea-axis-label">{point.label.replace("Evaluation ", "Eval ")}</text></g>;
        })}
      </svg></div> : <div className="ea-empty">No published results for this selection.</div>}
      <div className="ea-chart-legend"><span className="ea-up">● Improvement</span><span className="ea-down">● Decline</span><span>Hover on chart points for marks and percentage.</span></div>
    </Panel>
    <Panel title="Performance movement" subtitle="Percentage-point change from the previous available examination.">
      <div className="ea-movement">{coordinates.map((point, index) => {
        const delta = index ? Math.round((point.value - coordinates[index - 1].value) * 10) / 10 : null;
        return <div key={point.id}><span>{point.label}</span><strong>{point.value}%</strong>
          <small className={delta > 0 ? "ea-up" : delta < 0 ? "ea-down" : ""}>
            {delta === null ? "Starting result" : `${delta > 0 ? "+" : ""}${delta} pp ${delta > 0 ? "improved" : delta < 0 ? "declined" : "unchanged"}`}
          </small></div>;
      })}</div>
    </Panel>
  </>;
}

function EvaluationHistory({ exams, records, onOpenReport }) {
  return <Panel title="Evaluation history" subtitle="All examinations in chronological order. Select an examination to open its report.">
    <div className="ea-history">{[...exams].sort((a, b) => new Date(a.date) - new Date(b.date)).map((exam) => {
      const metrics = examMetrics(exam, records);
      return <button type="button" className="ea-history-row" key={exam.id} onClick={() => onOpenReport(exam.id)}>
        <time>{dateLabel(exam.date)}</time>
        <span className="ea-history-name"><strong>{exam.name}</strong><small>{exam.type} · {exam.subject} · Max {exam.maximumMarks}</small></span>
        <span><strong>{metrics.totalStudents}</strong><small>evaluated</small></span>
        <span><strong>{metrics.averageMarks}</strong><small>class average</small></span>
        <span><strong>{metrics.highest} / {metrics.lowest}</strong><small>highest / lowest</small></span>
        <b>View report →</b>
      </button>;
    })}</div>
  </Panel>;
}

function loadCompleteStudentRoster() {
  const storedStudents = loadStoredStudents();
  const storedById = new Map(storedStudents.map((student) => [String(student.id), student]));
  const baselineIds = new Set(initialStudents.map((student) => String(student.id)));

  // Keep the full original four-class roster, while preserving saved edits.
  const completeBaseline = initialStudents.map((student) =>
    storedById.get(String(student.id)) || student
  );
  const additionalStoredStudents = storedStudents.filter(
    (student) => !baselineIds.has(String(student.id))
  );
  return [...completeBaseline, ...additionalStoredStudents];
}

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

  return <div className="perf-mgmt-page-root ea-root">
    <header className="ea-page-header">
      <div><span className="ea-kicker">FACULTY ANALYTICS · {teacherProfile.subjectCode}</span>
        <h1>Academic Performance</h1>
        <p>Evaluation-wise reports, class comparisons and student progress.</p></div>
      <div className="ea-subject"><BookOpen size={16}/>{teacherProfile.subject}</div>
    </header>

    <nav className="ea-tabs" aria-label="Academic performance sections">
      {TABS.map(([id, label, Icon]) => <button type="button" key={id}
        className={activeTab === id ? "active" : ""} onClick={() => setActiveTab(id)}>
        <Icon size={16}/><span>{label}</span>
      </button>)}
    </nav>

    <main className="ea-content">
      {activeTab === "overview" && <EvaluationOverview exams={examinations} records={data.records}
        selectedExam={selectedExam} setSelectedExam={setSelectedExam}/>}
      {activeTab === "classes" && <ClassDistribution exams={examinations} records={data.records} classNames={classNames}/>}
      {activeTab === "scoreboard" && <StudentScoreboard students={students} exams={examinations}
        records={data.records} classNames={classNames}/>}
      {activeTab === "grades" && <GradeAnalysis exams={examinations} records={data.records}/>}
      {activeTab === "overall" && <OverallPerformance students={students} exams={examinations} records={data.records}/>}
      {activeTab === "trends" && <PerformanceTrends students={students} exams={examinations}
        records={data.records} classNames={classNames}/>}
      {activeTab === "history" && <EvaluationHistory exams={examinations} records={data.records} onOpenReport={openReport}/>}
      <footer className="ea-disclaimer">ⓘ Demo examination records are derived deterministically from the existing student marks. No live university examination integration is implemented.</footer>
    </main>
  </div>;
}

const TABS = [
  ["overview", "Overview", BarChart3],
  ["classes", "Class Distribution", Users],
  ["scoreboard", "Student Scoreboard", ClipboardList],
  ["grades", "Grade Analysis", Award],
  ["overall", "Overall Performance", GraduationCap],
  ["trends", "Performance Trends", Activity],
  ["history", "Evaluation History", CalendarDays]
];
