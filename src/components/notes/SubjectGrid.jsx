import React from "react";
import { useLanguage } from "../../context/LanguageContext";

export default function SubjectGrid({ subjects, selectedSubject, onSelectSubject }) {
  const { td } = useLanguage();
  return (
    <div className="subject-chips-slider">
      {subjects.map((subj) => (
        <button
          key={subj}
          onClick={() => onSelectSubject(subj)}
          className={`subject-chip ${selectedSubject === subj ? "active" : ""}`}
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