export default function ResumeList({
  resumes = [],
  selectedId,
  onSelect,
  onActivate,
  onDelete,
  busyId = null,
}) {
  if (resumes.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6 text-center text-sm text-gray-500">
        No resumes uploaded yet. Upload a PDF or DOCX resume to extract skills.
      </div>
    );
  }

  return (
    <ul className="space-y-2.5">
      {resumes.map((resume) => {
        const isSelected = selectedId === resume.id;
        return (
          <li
            key={resume.id}
            onClick={() => onSelect?.(resume)}
            className={`cursor-pointer bg-white border rounded-xl p-4 transition-colors ${
              isSelected
                ? "border-rose-500 ring-1 ring-rose-500 bg-[#fff5f5]/60"
                : "border-gray-200 hover:border-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-gray-900 truncate">
                    {resume.filename}
                  </p>
                  {resume.is_active && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {resume.skills?.length || 0} skills ·{" "}
                  {resume.experience_years != null
                    ? `${resume.experience_years} yrs exp`
                    : "Experience not detected"}
                </p>
              </div>

              <div
                className="flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {!resume.is_active && (
                  <button
                    type="button"
                    disabled={busyId === resume.id}
                    onClick={() => onActivate?.(resume.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100 disabled:opacity-50"
                  >
                    Active
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === resume.id}
                  onClick={() => onDelete?.(resume.id)}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
