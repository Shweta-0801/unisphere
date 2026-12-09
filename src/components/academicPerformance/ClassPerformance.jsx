import { Award, TrendingUp, ArrowRight } from "lucide-react";
import {
  teacherProfile,
  classesList,
  getClassMetrics,
  getStudentsByClass,
  PASS_MARKS,
  FIRST_CLASS_CUTOFF
} from "../../data/teacherDashboardData";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";

export default function ClassPerformance({
  students,
  onSelectClass,
  onTabChange
}) {
  const { user } = useAuth();
  const { td } = useLanguage();
  const teacherName = user?.name || teacherProfile.name;

  return (
    <div className="tchr-classes-view">
      {/* Header Info */}
      <div className="tchr-section-header-row">
        <div>
          <span className="tchr-sub-tag perf-tag">{td("One Teacher • One Subject • Multiple Classes")}</span>
          <h2 className="tchr-section-heading">{td("Class-Wise Academic Performance")}</h2>
          <p className="tchr-section-description">
            {td("Academic standing across all 4 sections taught by")} <strong>{teacherName}</strong> {td("in")} <strong>{td(teacherProfile.subject)}</strong>.
          </p>
        </div>
      </div>

      {/* Class Cards Grid */}
      <div className="tchr-class-deck-grid">
        {classesList.map((cls) => {
          const metrics = getClassMetrics(students, cls);
          const classStudents = getStudentsByClass(students, cls);
          const count = classStudents.length;

          // Component-wise averages
          const avgInternal = count > 0
            ? Number((classStudents.reduce((sum, s) => sum + (s.marks?.internal || 0), 0) / count).toFixed(1))
            : 0;
          const avgMidTerm = count > 0
            ? Number((classStudents.reduce((sum, s) => sum + (s.marks?.midTerm || 0), 0) / count).toFixed(1))
            : 0;
          const avgEndTerm = count > 0
            ? Number((classStudents.reduce((sum, s) => sum + (s.marks?.endTerm || 0), 0) / count).toFixed(1))
            : 0;
          const passRate = metrics.totalStudents > 0
            ? Number(((metrics.passCount / metrics.totalStudents) * 100).toFixed(1))
            : 0;

          return (
            <div key={cls} className="tchr-deck-card perf-deck-card">
              <div className="tchr-deck-top">
                <div>
                  <div className="tchr-deck-badge-row">
                    <span className="tchr-deck-class-name">{cls}</span>
                    <span className="tchr-deck-sub-code perf-code">CS-301</span>
                  </div>
                  <h3 className="tchr-deck-subject">{td(teacherProfile.subject)}</h3>
                </div>

                <div className="tchr-deck-score-badge">
                  <span className="tchr-deck-score-val text-indigo">{metrics.avgMarks}%</span>
                  <span className="tchr-deck-score-sub">{td("Section Average")}</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="tchr-deck-progress-box">
                <div className="tchr-deck-progress-bar">
                  <div
                    className={`tchr-deck-progress-fill ${
                      metrics.avgMarks >= 80
                        ? "fill-indigo"
                        : metrics.avgMarks >= 70
                        ? "fill-emerald"
                        : "fill-amber"
                    }`}
                    style={{ width: `${metrics.avgMarks}%` }}
                  />
                </div>
                <div className="tchr-deck-progress-labels">
                  <span>{td(`Pass Threshold: ${PASS_MARKS}%`)}</span>
                  <span>{metrics.avgMarks}% {td("Average Score")}</span>
                </div>
              </div>

              {/* Metrics Table inside card */}
              <div className="tchr-deck-stats-list">
                <div className="tchr-deck-stat-item">
                  <span className="stat-item-lbl">{td("Enrolled Students:")}</span>
                  <span className="stat-item-num">{metrics.totalStudents}</span>
                </div>
                <div className="tchr-deck-stat-item">
                  <span className="stat-item-lbl">{td("Highest Mark:")}</span>
                  <span className="stat-item-num text-success">{metrics.highestMarks} / 100</span>
                </div>
                <div className="tchr-deck-stat-item">
                  <span className="stat-item-lbl">{td("Lowest Mark:")}</span>
                  <span className="stat-item-num text-amber">{metrics.lowestMarks} / 100</span>
                </div>
                <div className="tchr-deck-stat-item">
                  <span className="stat-item-lbl">Pass Rate:</span>
                  <span className="stat-item-num text-success">{passRate}% ({metrics.passCount} Passed)</span>
                </div>
              </div>

              {/* Component breakdown */}
              <div className="tchr-component-pills-row">
                <div className="tchr-comp-pill">
                  <span className="comp-lbl">Internal (/30)</span>
                  <span className="comp-val">{avgInternal}</span>
                </div>
                <div className="tchr-comp-pill">
                  <span className="comp-lbl">Mid-Term (/30)</span>
                  <span className="comp-val">{avgMidTerm}</span>
                </div>
                <div className="tchr-comp-pill">
                  <span className="comp-lbl">End-Term (/40)</span>
                  <span className="comp-val">{avgEndTerm}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="tchr-deck-actions">
                <button
                  type="button"
                  onClick={() => {
                    onSelectClass(cls);
                    onTabChange("marks");
                  }}
                  className="tchr-deck-btn-primary perf-primary-btn"
                >
                  <Award size={14} />
                  <span>Inspect Marks</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectClass(cls);
                    onTabChange("performance");
                  }}
                  className="tchr-deck-btn-secondary"
                >
                  <TrendingUp size={14} />
                  <span>Grade Analysis</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparative Summary Table */}
      <div className="tchr-table-card-container">
        <div className="tchr-table-header">
          <div>
            <h3 className="tchr-table-title">Section Marks &amp; Component Comparison</h3>
            <p className="tchr-table-subtitle">Summary breakdown of marks across all 4 sections for Data Structures.</p>
          </div>
        </div>

        <div className="tchr-responsive-table-wrap">
          <table className="tchr-data-table">
            <thead>
              <tr>
                <th>Section</th>
                <th>Subject</th>
                <th>Students</th>
                <th>Average Marks</th>
                <th>Highest</th>
                <th>Lowest</th>
                <th>Pass Rate</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {classesList.map((cls) => {
                const metrics = getClassMetrics(students, cls);
                const passRate = metrics.totalStudents > 0
                  ? Number(((metrics.passCount / metrics.totalStudents) * 100).toFixed(1))
                  : 0;

                return (
                  <tr key={cls}>
                    <td>
                      <span className="tchr-cell-bold">{cls}</span>
                    </td>
                    <td>{teacherProfile.subject}</td>
                    <td>{metrics.totalStudents} Students</td>
                    <td>
                      <div className="tchr-cell-pct-row">
                        <span className="tchr-cell-pct-num text-indigo font-bold">{metrics.avgMarks}%</span>
                        <div className="tchr-mini-track">
                          <div
                            className={`tchr-mini-fill ${metrics.avgMarks >= FIRST_CLASS_CUTOFF ? "fill-indigo" : "fill-amber"}`}
                            style={{ width: `${metrics.avgMarks}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="text-success font-bold">{metrics.highestMarks}</span> / 100
                    </td>
                    <td>
                      <span className="text-amber font-bold">{metrics.lowestMarks}</span> / 100
                    </td>
                    <td>
                      <span className="tchr-pill-safe">{passRate}%</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectClass(cls);
                          onTabChange("marks");
                        }}
                        className="tchr-table-action-link perf-link-color"
                      >
                        <span>Open Marks</span>
                        <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
