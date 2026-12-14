import {
  calculateGrade,
  getAcademicStanding,
  getGradePillClass,
  MARKS_LIMITS
} from "../../data/teacherDashboardData";

export default function MarksOverview({ marksList }) {
  return (
    <div className="perf-section-box">
      <h3 className="perf-section-title">Subject-Wise Marks & Attendance Overview</h3>
      <p className="perf-section-sub">
        Comparison between student marks and attendance percentage.
      </p>

      <div className="perf-table-wrap">
        <table className="perf-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Subject</th>
              <th>Marks</th>
              <th>Grade</th>
              <th>Attendance %</th>
              <th>Performance Bar</th>
              <th>Academic Status</th>
            </tr>
          </thead>
          <tbody>
            {marksList.map((item) => {
              const grade = calculateGrade(item.marks);
              const standing = getAcademicStanding(item.marks);
              const isLowAtt = item.attendance < 75;

              return (
                <tr key={item.id}>
                  <td className="perf-font-bold">{item.student}</td>
                  <td>{item.subject}</td>
                  <td>
                    <span className={standing.isRemedial ? "text-danger" : "text-dark"}>
                      {item.marks} / {MARKS_LIMITS.total}
                    </span>
                  </td>
                  <td>
                    <span className={`tchr-grade-pill ${getGradePillClass(grade)}`}>
                      {grade}
                    </span>
                  </td>
                  <td>
                    <span className={isLowAtt ? "text-danger" : "text-success"}>
                      {item.attendance}% {isLowAtt ? "⚠️ Low" : ""}
                    </span>
                  </td>
                  <td style={{ minWidth: "140px" }}>
                    <div className="perf-progress-track">
                      <div
                        className={`perf-progress-fill ${standing.isRemedial ? "fill-danger" : "fill-primary"}`}
                        style={{ width: `${Math.min(100, Math.max(0, item.marks))}%` }}
                      />
                    </div>
                  </td>
                  <td>
                    <span className={`perf-badge ${standing.isRemedial ? "badge-danger" : "badge-success"}`}>
                      {standing.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
