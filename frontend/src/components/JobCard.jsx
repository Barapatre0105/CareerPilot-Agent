import ScoreBadge from "./ScoreBadge.jsx";
import SkillChips from "./SkillChips.jsx";

export default function JobCard({ job, onSave, saving = false }) {
  const shortDescription =
    job.description && job.description.length > 200
      ? `${job.description.slice(0, 200)}...`
      : job.description;

  const companyInitial = (job.company || "J").trim().charAt(0).toUpperCase();

  return (
    <article className="bg-[#fff5f5] hover:bg-white border border-rose-100 hover:border-rose-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-12 w-12 rounded-xl bg-white border border-rose-100 shadow-sm flex items-center justify-center shrink-0 font-bold text-lg text-rose-600">
            {companyInitial}
          </div>

          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 leading-snug">
              {job.title}
            </h3>
            <p className="text-xs font-medium text-rose-600 mt-0.5">
              Via {job.company}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500">
              {job.location && (
                <span className="inline-flex items-center gap-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-3.5 w-3.5 text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  {job.location}
                </span>
              )}
              {job.salary_text && (
                <span className="font-semibold text-emerald-700">
                  {job.salary_text}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0">
          <ScoreBadge score={job.match_score} note={job.note} />
        </div>
      </div>

      {shortDescription && (
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {shortDescription}
        </p>
      )}

      {(job.matched_skills?.length > 0 || job.missing_skills?.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Matched skills
            </p>
            <SkillChips
              skills={job.matched_skills || []}
              variant="matched"
              emptyText="None matched yet"
            />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Missing skills
            </p>
            <SkillChips
              skills={job.missing_skills || []}
              variant="missing"
              emptyText="No missing skills"
            />
          </div>
        </div>
      )}

      {job.note && job.match_score !== null && job.match_score !== undefined && (
        <p className="text-xs text-slate-600 bg-white/80 border border-rose-100 rounded-lg px-3 py-2">
          {job.note}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-rose-100">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-rose-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {job.source}
        </span>

        <div className="flex items-center gap-2">
          {onSave && (
            <button
              type="button"
              onClick={() => onSave(job)}
              disabled={job.is_saved || saving}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                job.is_saved
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                  : "bg-white text-slate-700 border border-rose-200 hover:border-rose-400 hover:text-rose-600"
              }`}
            >
              <span>{job.is_saved ? "Saved" : saving ? "Saving..." : "Save Job"}</span>
            </button>
          )}
          <a
            href={job.apply_url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 shadow-sm transition-colors"
          >
            Apply Now
          </a>
        </div>
      </div>
    </article>
  );
}
