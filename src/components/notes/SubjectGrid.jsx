import { useLanguage } from "../../context/LanguageContext";

export default function SubjectGrid({ subjects, selectedSubject, onSelectSubject }) {
  const { td } = useLanguage();
  return (
    <div className="subject-chips-slider" role="group" aria-label="Filter notes by subject">
      {subjects.map((subj) => (
        <button
          key={subj}
          type="button"
          onClick={() => onSelectSubject(subj)}
          className={`subject-chip ${selectedSubject === subj ? "active" : ""}`}
          aria-pressed={selectedSubject === subj}
        >
          {subj === "All Subjects" && "📑 "}
          {subj === "DBMS" && "🗄️ "}
          {subj === "Data Structures" && "🌳 "}
          {subj === "Operating Systems" && "⚡ "}
          {subj === "Computer Networks" && "🌐 "}
          {subj === "AI & Machine Learning" && "🤖 "}
          {subj === "Compiler Design" && "⚙️ "}
          {td(subj)}
        </button>
      ))}
    </div>
  );
}
