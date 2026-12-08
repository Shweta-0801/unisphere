import { ArrowRight, BookOpen, CheckCircle2 } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

export default function SubjectGrid({
  semester,
  subjects,
  onSelectSubject
}) {
  const { td } = useLanguage();

  if (!subjects || subjects.length === 0) {
    return (
      <div className="empty-results-box">
        <div className="subject-empty-icon" aria-hidden="true">
          <BookOpen size={32} />
        </div>
        <h3>{td("No Subjects Found")}</h3>
        <p style={{ maxWidth: "440px", margin: "0 auto", color: "var(--text-muted)", fontSize: "13.5px" }}>
          {td(`No subjects are configured for ${semester} yet.`)}
        </p>
      </div>
    );
  }

  return (
    <div className="subject-cards-grid" role="list" aria-label={`Subjects in ${semester}`}>
      {subjects.map((subj) => (
        <button
          key={subj.name}
          type="button"
          role="listitem"
          onClick={() => onSelectSubject(subj.name)}
          className="subject-folder-card"
          aria-label={`Open ${subj.name} notes (${subj.totalCount} available)`}
        >
          <div className="subject-card-head">
            <div className="subject-card-icon" aria-hidden="true">
              <span>{subj.icon || "📘"}</span>
            </div>
            <span className="subject-code-pill">{subj.code || "COURSE"}</span>
          </div>

          <div className="subject-card-body">
            <h3 className="subject-card-title">{td(subj.name)}</h3>
            <p className="subject-card-desc">{td(subj.description)}</p>
          </div>

          <div className="subject-card-footer">
            <div className="subject-count-group">
              <span className="subject-note-count">
                📄 {subj.totalCount} {subj.totalCount === 1 ? td("Note") : td("Notes")}
              </span>
              {subj.verifiedCount > 0 && (
                <span className="subject-verified-count">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>{subj.verifiedCount} {td("Verified")}</span>
                </span>
              )}
            </div>
            <span className="subject-open-cue">
              <span>{td("Open")}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
