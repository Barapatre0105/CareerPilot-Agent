import { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import * as profileService from "../../services/profileService.js";
import { ConfirmDialog, SectionCard, TagInput } from "./ProfileUI.jsx";

const ALLOWED_EXTS = [".pdf", ".doc", ".docx"];
const MAX_MB = 5;

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ResumeSectionCard({
  activeResume,
  onChanged,
  notify,
}) {
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState("");

  // Review & edit parsed data state
  const [reviewResume, setReviewResume] = useState(null);
  const [parsedDraft, setParsedDraft] = useState(null);
  const [savingParsed, setSavingParsed] = useState(false);

  const openReviewFor = (resume) => {
    const pd = resume?.parsed_data || {};
    setReviewResume(resume);
    setParsedDraft({
      name: pd.name || "",
      email: pd.email || "",
      phone: pd.phone || "",
      experience_years:
        pd.experience_years ?? resume?.experience_years ?? "",
      skills: pd.skills || resume?.skills || [],
      education: Array.isArray(pd.education) ? pd.education : [],
      experience: Array.isArray(pd.experience) ? pd.experience : [],
      overwrite_existing: false,
    });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext))) {
      setError("Unsupported file type. Please upload a PDF, DOC, or DOCX file.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`File exceeds maximum size of ${MAX_MB} MB.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded = await profileService.uploadProfileResume(file);
      notify("success", `Uploaded "${uploaded.filename}". Review extracted details below.`);
      await onChanged();
      openReviewFor(uploaded);
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to upload resume.";
      setError(msg);
      notify("error", msg);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async () => {
    if (!activeResume) return;
    setDownloading(true);
    try {
      await profileService.downloadProfileResume(
        activeResume.id,
        activeResume.filename
      );
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to download resume.");
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!activeResume) return;
    setDeleting(true);
    try {
      await profileService.deleteProfileResume(activeResume.id);
      setConfirmDeleteOpen(false);
      if (reviewResume?.id === activeResume.id) {
        setReviewResume(null);
        setParsedDraft(null);
      }
      notify("success", "Resume deleted.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete resume.");
    } finally {
      setDeleting(false);
    }
  };

  const handleApplyParsed = async (e) => {
    e.preventDefault();
    if (!reviewResume || !parsedDraft) return;
    setSavingParsed(true);
    try {
      const payload = {
        name: parsedDraft.name.trim() || null,
        email: parsedDraft.email.trim() || null,
        phone: parsedDraft.phone.trim() || null,
        experience_years:
          parsedDraft.experience_years !== "" &&
          parsedDraft.experience_years !== null
            ? Number(parsedDraft.experience_years)
            : null,
        skills: parsedDraft.skills,
        education: parsedDraft.education,
        experience: parsedDraft.experience,
        overwrite_existing: parsedDraft.overwrite_existing,
      };
      const res = await profileService.applyParsedResume(reviewResume.id, payload);
      notify(
        "success",
        `Saved parsed data (${res.skills_added} skills, ${res.education_added} education, ${res.employment_added} employment added).`
      );
      setReviewResume(null);
      setParsedDraft(null);
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to save parsed details.");
    } finally {
      setSavingParsed(false);
    }
  };

  return (
    <SectionCard
      id="resume"
      title="Resume"
      subtitle="Upload your latest PDF, DOC, or DOCX resume (max 5 MB). Recruiters use this to evaluate your profile."
      icon={FileText}
      action={
        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm transition-colors">
          {activeResume ? (
            <RefreshCw className="h-3.5 w-3.5" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          <span>
            {uploading
              ? "Uploading..."
              : activeResume
              ? "Replace Resume"
              : "Upload Resume"}
          </span>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      }
    >
      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {activeResume ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="h-10 w-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {activeResume.filename}
                </p>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Uploaded
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Uploaded on{" "}
                {new Date(activeResume.created_at).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
                {activeResume.file_size
                  ? ` · ${formatBytes(activeResume.file_size)}`
                  : ""}
                {activeResume.skills?.length
                  ? ` · ${activeResume.skills.length} skills extracted`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openReviewFor(activeResume)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Review Parsed Info</span>
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              <span>{downloading ? "Downloading..." : "Download"}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      ) : (
        <label className="cursor-pointer block rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/30 hover:bg-blue-50/60 transition-colors p-8 text-center space-y-2">
          <Upload className="h-8 w-8 text-blue-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">
            Click to upload your resume
          </p>
          <p className="text-xs text-slate-500">
            Supported formats: PDF, DOC, DOCX · Max size: {MAX_MB} MB
          </p>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      )}

      {/* Review & Edit Parsed Resume Data Panel */}
      {reviewResume && parsedDraft && (
        <form
          onSubmit={handleApplyParsed}
          className="mt-5 rounded-xl border border-blue-200 bg-blue-50/30 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Review & Edit Extracted Resume Details
              </h3>
              <p className="text-xs text-slate-600">
                Verify extracted name, contact info, skills, education, and experience before saving to your profile.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReviewResume(null);
                setParsedDraft(null);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={parsedDraft.name}
                onChange={(e) =>
                  setParsedDraft((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={parsedDraft.email}
                onChange={(e) =>
                  setParsedDraft((p) => ({ ...p, email: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={parsedDraft.phone}
                onChange={(e) =>
                  setParsedDraft((p) => ({ ...p, phone: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Experience (Years)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="60"
                value={parsedDraft.experience_years}
                onChange={(e) =>
                  setParsedDraft((p) => ({
                    ...p,
                    experience_years: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Extracted Skills
            </label>
            <TagInput
              values={parsedDraft.skills}
              onChange={(skills) =>
                setParsedDraft((p) => ({ ...p, skills }))
              }
              placeholder="Add or adjust extracted skills"
            />
          </div>

          {parsedDraft.education.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Extracted Education ({parsedDraft.education.length})
              </label>
              {parsedDraft.education.map((edu, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-white p-2.5 rounded-lg border border-slate-200"
                >
                  <input
                    type="text"
                    value={edu.degree || ""}
                    placeholder="Degree"
                    onChange={(e) => {
                      const next = [...parsedDraft.education];
                      next[idx] = { ...next[idx], degree: e.target.value };
                      setParsedDraft((p) => ({ ...p, education: next }));
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={edu.institution || ""}
                    placeholder="University / College"
                    onChange={(e) => {
                      const next = [...parsedDraft.education];
                      next[idx] = { ...next[idx], institution: e.target.value };
                      setParsedDraft((p) => ({ ...p, education: next }));
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={edu.end_year || ""}
                      placeholder="Year"
                      onChange={(e) => {
                        const next = [...parsedDraft.education];
                        next[idx] = {
                          ...next[idx],
                          end_year: e.target.value ? Number(e.target.value) : null,
                        };
                        setParsedDraft((p) => ({ ...p, education: next }));
                      }}
                      className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setParsedDraft((p) => ({
                          ...p,
                          education: p.education.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-xs text-rose-600 font-semibold px-2"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {parsedDraft.experience.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Extracted Experience ({parsedDraft.experience.length})
              </label>
              {parsedDraft.experience.map((exp, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-white p-2.5 rounded-lg border border-slate-200"
                >
                  <input
                    type="text"
                    value={exp.job_title || ""}
                    placeholder="Job Title"
                    onChange={(e) => {
                      const next = [...parsedDraft.experience];
                      next[idx] = { ...next[idx], job_title: e.target.value };
                      setParsedDraft((p) => ({ ...p, experience: next }));
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={exp.company_name || ""}
                    placeholder="Company"
                    onChange={(e) => {
                      const next = [...parsedDraft.experience];
                      next[idx] = { ...next[idx], company_name: e.target.value };
                      setParsedDraft((p) => ({ ...p, experience: next }));
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setParsedDraft((p) => ({
                        ...p,
                        experience: p.experience.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-xs text-rose-600 font-semibold text-left sm:text-right px-2"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={parsedDraft.overwrite_existing}
                onChange={(e) =>
                  setParsedDraft((p) => ({
                    ...p,
                    overwrite_existing: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Overwrite existing name/contact if already filled</span>
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setReviewResume(null);
                  setParsedDraft(null);
                }}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingParsed}
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {savingParsed ? "Saving..." : "Save to Profile"}
              </button>
            </div>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Resume"
        message={`Delete "${activeResume?.filename}"? This removes the uploaded file and extracted resume data.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </SectionCard>
  );
}
