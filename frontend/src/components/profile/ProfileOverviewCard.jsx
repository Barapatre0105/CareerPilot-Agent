import {
  Camera,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  Eye,
  FileText,
  Globe,
  Lightbulb,
  Lock,
  Sparkles,
  Trash2,
} from "lucide-react";
import ProfileAvatar from "./ProfileAvatar.jsx";

export default function ProfileOverviewCard({
  data,
  photoUrl,
  onOpenPhotoModal,
  onRequestRemovePhoto,
  onToggleVisibility,
  visibilityBusy,
  onOpenPreview,
  onDownloadResume,
  onJumpToSection,
}) {
  const { profile, completion, active_resume: resume, personal_details: pd } = data;
  const pct = completion?.percentage ?? 0;
  const isPublic = (profile?.visibility || "public") === "public";
  const displayName = pd?.full_name || data.account_name || "Job Seeker";

  const barColor =
    pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-blue-600" : "bg-amber-500";

  return (
    <section
      id="overview"
      className="scroll-mt-24 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-5"
    >
      {/* Top Row: Identity + Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <div className="flex flex-col items-start sm:items-center gap-2 shrink-0">
            <ProfileAvatar
              photoUrl={photoUrl}
              name={displayName}
              size="xl"
              onClick={onOpenPhotoModal}
              showCameraBadge
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenPhotoModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 text-[11px] font-semibold hover:bg-blue-100 transition-colors"
              >
                <Camera className="h-3 w-3" />
                <span>{photoUrl ? "Change Photo" : "Upload Photo"}</span>
              </button>
              {photoUrl && (
                <button
                  type="button"
                  onClick={onRequestRemovePhoto}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 text-[11px] font-semibold hover:bg-rose-100 transition-colors"
                  title="Remove profile photo"
                  aria-label="Remove profile photo"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900 truncate">
                {displayName}
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  isPublic
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {isPublic ? (
                  <Globe className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                {isPublic ? "Public Profile" : "Private Profile"}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              {profile?.headline ||
                "Add a crisp Resume Headline so recruiters immediately understand your strengths."}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-0.5">
              <span>
                Last updated:{" "}
                <strong className="text-slate-700">
                  {profile?.updated_at
                    ? new Date(profile.updated_at).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : "Not saved yet"}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                Resume:{" "}
                <strong className="text-slate-700">
                  {resume ? resume.filename : "Not uploaded"}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={visibilityBusy}
            onClick={() => onToggleVisibility(isPublic ? "private" : "public")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            {isPublic ? (
              <>
                <Lock className="h-3.5 w-3.5 text-amber-600" />
                <span>Set Private</span>
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5 text-emerald-600" />
                <span>Set Public</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPreview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Profile</span>
          </button>

          <button
            type="button"
            onClick={() => onJumpToSection("headline")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm transition-colors"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Profile</span>
          </button>

          {resume && (
            <button
              type="button"
              onClick={() => onDownloadResume(resume)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              <span>Download Resume</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-xl bg-blue-50/50 border border-blue-100 p-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-bold text-slate-900">
              Profile Completion
            </span>
          </div>
          <span className="text-lg font-extrabold text-blue-700">{pct}%</span>
        </div>

        <div className="w-full h-3 rounded-full bg-slate-200/80 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Section Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          {(completion?.sections || []).map((sec) => (
            <button
              key={sec.key}
              type="button"
              onClick={() => onJumpToSection(sec.key)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                sec.completed
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                  : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-700"
              }`}
              title={
                sec.completed
                  ? `${sec.label}: Completed (${sec.weight}%)`
                  : `${sec.label}: Pending (+${sec.weight}%)`
              }
            >
              {sec.completed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>{sec.label}</span>
              <span className="text-[10px] opacity-75">
                {sec.completed ? "Done" : `+${sec.weight}%`}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Suggestions */}
      {completion?.suggestions?.length > 0 && (
        <div className="rounded-xl bg-amber-50/60 border border-amber-200/70 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-800">
            <Lightbulb className="h-4 w-4 text-amber-600" />
            <span>Profile Completeness Suggestions</span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-amber-900">
            {completion.suggestions.slice(0, 4).map((tip, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-amber-600 font-bold">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
