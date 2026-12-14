import { useState } from "react";

export default function SkillTagList({
  skills = [],
  variant = "neutral",
  editable = false,
  onChange,
  emptyText = "No skills listed.",
}) {
  const [newSkill, setNewSkill] = useState("");

  const variantClasses = {
    neutral: "bg-gray-100 text-gray-800 border-gray-200",
    matched: "bg-emerald-50 text-emerald-800 border-emerald-200",
    missing: "bg-rose-50 text-rose-800 border-rose-200",
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const cleaned = newSkill.trim();
    if (!cleaned || !onChange) return;
    if (!skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      onChange([...skills, cleaned]);
    }
    setNewSkill("");
  };

  const handleRemove = (skillToRemove) => {
    if (!onChange) return;
    onChange(skills.filter((s) => s !== skillToRemove));
  };

  return (
    <div className="space-y-2">
      {skills.length === 0 ? (
        <p className="text-xs text-gray-500">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <span
              key={skill}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                variantClasses[variant] || variantClasses.neutral
              }`}
            >
              <span>{skill}</span>
              {editable && (
                <button
                  type="button"
                  onClick={() => handleRemove(skill)}
                  aria-label={`Remove ${skill}`}
                  className="ml-0.5 text-gray-500 hover:text-gray-900 font-bold leading-none"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {editable && (
        <form onSubmit={handleAdd} className="flex gap-2 pt-1">
          <input
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            placeholder="Add a skill (e.g. Python, SQL)"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-gray-800 text-white text-xs font-medium hover:bg-gray-900 transition-colors"
          >
            Add skill
          </button>
        </form>
      )}
    </div>
  );
}
