import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  X,
} from "lucide-react";
import ProfileAvatar from "./ProfileAvatar.jsx";

export function SectionCard({
  id,
  title,
  subtitle,
  icon: Icon,
  action,
  children,
  badge,
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_4px_20px_rgba(37,99,235,0.06)] transition-shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && (
            <span className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
              <Icon className="h-4.5 w-4.5" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="pt-4">{children}</div>
    </section>
  );
}

export function EditActionButton({ onClick, label = "Edit" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors"
    >
      <Pencil className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  );
}

export function AddActionButton({ onClick, label = "Add" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm transition-colors"
    >
      <Plus className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  );
}

export function EmptySectionState({ message, actionLabel, onAction }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center space-y-2">
      <p className="text-sm text-slate-500">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}

export function TagInput({
  values = [],
  onChange,
  placeholder = "Type and press Enter or Add",
}) {
  const [draft, setDraft] = useState("");

  const addTag = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    if (!values.some((v) => v.toLowerCase() === cleaned.toLowerCase())) {
      onChange([...values, cleaned]);
    }
    setDraft("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag();
    }
  };

  return (
    <div className="space-y-2">
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== tag))}
                className="text-blue-500 hover:text-blue-800"
                aria-label={`Remove ${tag}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={addTag}
          className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900"
        >
          Add
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = "Confirm Delete",
  message = "Are you sure you want to delete this item? This action cannot be undone.",
  confirmLabel = "Delete",
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-sm text-slate-600 mt-1">{message}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({ toast, onClose }) {
  if (!toast) return null;
  const isError = toast.type === "error";
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 shadow-lg border flex items-start gap-2.5 text-sm ${
        isError
          ? "bg-rose-50 border-rose-200 text-rose-800"
          : "bg-emerald-50 border-emerald-200 text-emerald-800"
      }`}
    >
      {isError ? (
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
      )}
      <span className="flex-1 font-medium">{toast.message}</span>
      <button
        type="button"
        onClick={onClose}
        className="text-slate-400 hover:text-slate-700"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ProfilePreviewModal({ open, onClose, data, photoUrl }) {
  const [viewMode, setViewMode] = useState("recruiter");
  if (!open || !data) return null;
  const {
    profile,
    personal_details: pd,
    active_resume: resume,
    skills = [],
    employments = [],
    educations = [],
    it_skills = [],
    projects = [],
    accomplishments = {},
    career_preferences: cp = {},
    languages = [],
  } = data;

  const displayName = pd?.full_name || data.account_name || "Job Seeker";
  const locationParts = [pd?.current_city, pd?.state, pd?.country].filter(Boolean);
  const isPrivate = (profile?.visibility || "public") === "private";
  const isRecruiterView = viewMode === "recruiter";
  const visiblePhotoUrl = isRecruiterView && isPrivate ? null : photoUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isRecruiterView ? "Recruiter Profile Preview" : "My Profile Preview"}
              </h3>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                {isPrivate ? (
                  <>
                    <Lock className="h-3 w-3 text-amber-600" />
                    <span>Currently Private — hidden from recruiter search</span>
                  </>
                ) : (
                  <>
                    <Globe className="h-3 w-3 text-emerald-600" />
                    <span>Public Profile — visible to recruiters</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode("recruiter")}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  isRecruiterView
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Recruiter View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("owner")}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  !isRecruiterView
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                My Full View
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
            <ProfileAvatar
              photoUrl={visiblePhotoUrl}
              name={displayName}
              size="xl"
              variant="dark"
            />
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold">{displayName}</h2>
                {isRecruiterView && isPrivate && photoUrl && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-medium text-blue-100">
                    <Lock className="h-3 w-3" />
                    Photo hidden while Private
                  </span>
                )}
              </div>
              {profile?.headline && (
                <p className="text-sm text-blue-100">{profile.headline}</p>
              )}
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-blue-100">
                {locationParts.length > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {locationParts.join(", ")}
                  </span>
                )}
                {pd?.show_contact_to_recruiters || !isRecruiterView ? (
                  <>
                    {(pd?.email || data.account_email) && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" />
                        {pd?.email || data.account_email}
                      </span>
                    )}
                    {pd?.mobile && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {pd.mobile}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 opacity-90">
                    <EyeOff className="h-3.5 w-3.5" />
                    Contact details hidden by privacy preference
                  </span>
                )}
                {resume && (
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    Resume: {resume.filename}
                  </span>
                )}
              </div>
            </div>
          </div>

          {profile?.profile_summary && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-1.5">
                Profile Summary
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {profile.profile_summary}
              </p>
            </div>
          )}

          {skills.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Key Skills</h4>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <span
                    key={s.id}
                    className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
                  >
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {employments.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Employment</h4>
              <div className="space-y-3">
                {employments.map((e) => (
                  <div key={e.id} className="border-l-2 border-blue-200 pl-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {e.job_title} · {e.company_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {e.employment_type}
                      {e.location ? ` · ${e.location}` : ""}
                      {e.joining_date ? ` · ${e.joining_date}` : ""} –{" "}
                      {e.is_current ? "Present" : e.leaving_date || "N/A"}
                    </p>
                    {e.description && (
                      <p className="text-xs text-slate-600 mt-1">{e.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {educations.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Education</h4>
              <div className="space-y-2">
                {educations.map((ed) => (
                  <div key={ed.id}>
                    <p className="text-sm font-semibold text-slate-900">
                      {ed.degree}
                      {ed.specialization ? ` (${ed.specialization})` : ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ed.institution}
                      {ed.start_year || ed.end_year
                        ? ` · ${ed.start_year || "?"} - ${ed.is_pursuing ? "Pursuing" : ed.end_year || "?"}`
                        : ""}
                      {ed.score ? ` · ${ed.grading_system || "Score"}: ${ed.score}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {it_skills.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">IT Skills</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {it_skills.map((it) => (
                  <div
                    key={it.id}
                    className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-900">{it.name}</span>
                    {it.version ? ` v${it.version}` : ""} — {it.proficiency} (
                    {it.experience_years}y {it.experience_months}m)
                  </div>
                ))}
              </div>
            </div>
          )}

          {projects.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Projects</h4>
              <div className="space-y-2.5">
                {projects.map((p) => (
                  <div key={p.id} className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                    <p className="text-sm font-semibold text-slate-900">
                      {p.title}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({p.project_type})
                      </span>
                    </p>
                    {p.description && (
                      <p className="text-xs text-slate-600 mt-1">{p.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {(accomplishments?.certifications?.length > 0 ||
            accomplishments?.achievements?.length > 0 ||
            accomplishments?.publications?.length > 0 ||
            accomplishments?.patents?.length > 0 ||
            accomplishments?.trainings?.length > 0) && (
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">
                Accomplishments
              </h4>
              <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                {accomplishments.certifications?.map((c) => (
                  <li key={`c-${c.id}`}>
                    Certification: {c.name} ({c.issuing_organization})
                  </li>
                ))}
                {accomplishments.achievements?.map((a) => (
                  <li key={`a-${a.id}`}>Award: {a.title}</li>
                ))}
                {accomplishments.publications?.map((p) => (
                  <li key={`pub-${p.id}`}>
                    Publication: {p.title}
                    {p.publisher ? ` (${p.publisher})` : ""}
                  </li>
                ))}
                {accomplishments.patents?.map((pt) => (
                  <li key={`pat-${pt.id}`}>
                    Patent: {pt.title}
                    {pt.status ? ` (${pt.status})` : ""}
                  </li>
                ))}
                {accomplishments.trainings?.map((t) => (
                  <li key={`tr-${t.id}`}>
                    Training: {t.name}
                    {t.organization ? ` (${t.organization})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(cp?.job_role ||
            cp?.desired_job_role ||
            cp?.preferred_job_roles?.length > 0 ||
            cp?.current_industry ||
            cp?.preferred_work_locations?.length > 0 ||
            cp?.work_mode ||
            languages.length > 0 ||
            pd?.show_dob_gender ||
            pd?.linkedin_url ||
            pd?.github_url ||
            pd?.portfolio_url) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600">
              <div>
                <span className="font-semibold text-slate-800">Career Preferences: </span>
                {[
                  cp.job_role || cp.desired_job_role,
                  cp.current_industry || cp.preferred_industry,
                  cp.desired_job_type,
                  cp.desired_employment_type || cp.preferred_employment_type,
                  cp.preferred_work_locations?.length > 0
                    ? cp.preferred_work_locations.join(", ")
                    : cp.preferred_work_location,
                  cp.preferred_salary_min !== null &&
                  cp.preferred_salary_min !== undefined &&
                  cp.preferred_salary_max !== null &&
                  cp.preferred_salary_max !== undefined
                    ? `${cp.preferred_salary_min}-${cp.preferred_salary_max} LPA`
                    : cp.expected_ctc,
                  cp.preferred_shift,
                  cp.work_mode,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Not set"}
              </div>
              <div>
                <span className="font-semibold text-slate-800">Languages: </span>
                {languages.map((l) => l.language).join(", ") || "Not set"}
              </div>
              {pd?.show_dob_gender && (pd?.date_of_birth || pd?.gender) && (
                <div>
                  <span className="font-semibold text-slate-800">Personal Info: </span>
                  {[pd.date_of_birth && `DOB: ${pd.date_of_birth}`, pd.gender]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
              {(pd?.linkedin_url || pd?.github_url || pd?.portfolio_url) && (
                <div className="flex flex-wrap gap-3">
                  {pd.linkedin_url && (
                    <a
                      href={pd.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      LinkedIn
                    </a>
                  )}
                  {pd.github_url && (
                    <a
                      href={pd.github_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      GitHub
                    </a>
                  )}
                  {pd.portfolio_url && (
                    <a
                      href={pd.portfolio_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Portfolio
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
