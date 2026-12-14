import { useState } from "react";
import {
  Briefcase,
  Code2,
  ExternalLink,
  Eye,
  FolderGit2,
  GraduationCap,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import * as profileService from "../../services/profileService.js";
import {
  AddActionButton,
  ConfirmDialog,
  EmptySectionState,
  SectionCard,
  TagInput,
} from "./ProfileUI.jsx";

const EMPTY_EMPLOYMENT = {
  company_name: "",
  job_title: "",
  employment_type: "Full-time",
  joining_date: "",
  leaving_date: "",
  is_current: false,
  location: "",
  description: "",
  skills_used: [],
};

export function EmploymentSectionCard({
  employmentStatus,
  employments = [],
  onChanged,
  notify,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EMPLOYMENT);
  const [saving, setSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleStatusChange = async (newStatus) => {
    setStatusSaving(true);
    try {
      await profileService.updateMyProfile({
        employment_status: newStatus || null,
      });
      notify("success", "Employment status updated.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to update status.");
    } finally {
      setStatusSaving(false);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_EMPLOYMENT);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      company_name: item.company_name || "",
      job_title: item.job_title || "",
      employment_type: item.employment_type || "Full-time",
      joining_date: item.joining_date || "",
      leaving_date: item.leaving_date || "",
      is_current: Boolean(item.is_current),
      location: item.location || "",
      description: item.description || "",
      skills_used: item.skills_used || [],
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.company_name.trim() || !form.job_title.trim()) {
      setFormError("Company name and job title are required.");
      return;
    }
    if (
      !form.is_current &&
      form.joining_date &&
      form.leaving_date &&
      form.leaving_date < form.joining_date
    ) {
      setFormError("Leaving date cannot be earlier than joining date.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...form,
        company_name: form.company_name.trim(),
        job_title: form.job_title.trim(),
        joining_date: form.joining_date || null,
        leaving_date: form.is_current ? null : form.leaving_date || null,
        location: form.location.trim() || null,
        description: form.description.trim() || null,
      };
      if (editingId) {
        await profileService.updateSectionItem("employment", editingId, payload);
        notify("success", "Employment updated.");
      } else {
        await profileService.createSectionItem("employment", payload);
        notify("success", "Employment added.");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      setFormError(err.response?.data?.detail || "Failed to save employment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await profileService.deleteSectionItem("employment", deleteTarget.id);
      setDeleteTarget(null);
      notify("success", "Employment record deleted.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete record.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionCard
      id="employment"
      title="Employment"
      subtitle="Add your current and previous work experience in chronological order."
      icon={Briefcase}
      action={<AddActionButton onClick={openAdd} label="Add Employment" />}
    >
      {/* Current Employment Status */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3">
        <span className="text-xs font-semibold text-slate-700">
          Current Status:
        </span>
        <div className="flex flex-wrap gap-2">
          {[
            { value: "employed", label: "Employed" },
            { value: "unemployed", label: "Unemployed" },
            { value: "fresher", label: "Fresher" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={statusSaving}
              onClick={() => handleStatusChange(opt.value)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                employmentStatus === opt.value
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-600 border-slate-300 hover:border-blue-400"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? "Edit Employment" : "Add Employment"}
          </h3>
          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Job Title / Designation *
              </label>
              <input
                type="text"
                required
                value={form.job_title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, job_title: e.target.value }))
                }
                placeholder="e.g. Python Developer"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={form.company_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, company_name: e.target.value }))
                }
                placeholder="e.g. Acme Tech"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Employment Type
              </label>
              <select
                value={form.employment_type}
                onChange={(e) =>
                  setForm((f) => ({ ...f, employment_type: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Job Location
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) =>
                  setForm((f) => ({ ...f, location: e.target.value }))
                }
                placeholder="e.g. Bengaluru / Remote"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={form.joining_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, joining_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Leaving Date
              </label>
              <input
                type="date"
                disabled={form.is_current}
                value={form.is_current ? "" : form.leaving_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, leaving_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:bg-slate-100"
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 mt-1.5">
                <input
                  type="checkbox"
                  checked={form.is_current}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      is_current: e.target.checked,
                      leaving_date: e.target.checked ? "" : f.leaving_date,
                    }))
                  }
                />
                <span>Currently working here</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Job Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Key responsibilities and measurable impact..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Skills Used
            </label>
            <TagInput
              values={form.skills_used}
              onChange={(skills_used) =>
                setForm((f) => ({ ...f, skills_used }))
              }
              placeholder="Add skill used in this role"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}

      {employments.length === 0 ? (
        <EmptySectionState
          message={
            employmentStatus === "fresher"
              ? "Marked as Fresher. You can still add internships or part-time roles if applicable."
              : "No employment records added yet."
          }
          actionLabel="Add Employment"
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-3">
          {employments.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 p-4 hover:border-blue-200 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {item.job_title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {item.employment_type}
                    </span>
                    {item.is_current && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-slate-700 mt-0.5">
                    {item.company_name}
                    {item.location ? ` · ${item.location}` : ""}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.joining_date || "Start N/A"} –{" "}
                    {item.is_current ? "Present" : item.leaving_date || "End N/A"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    aria-label="Edit employment"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete employment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {item.description && (
                <p className="text-xs text-slate-600 mt-2 whitespace-pre-line">
                  {item.description}
                </p>
              )}
              {item.skills_used?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {item.skills_used.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-medium"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Employment"
        message={`Delete "${deleteTarget?.job_title}" at "${deleteTarget?.company_name}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}

const EMPTY_EDUCATION = {
  education_level: "Graduation",
  degree: "",
  specialization: "",
  institution: "",
  location: "",
  start_year: "",
  end_year: "",
  grading_system: "CGPA (Scale 10)",
  score: "",
  is_pursuing: false,
};

export function EducationSectionCard({ educations = [], onChanged, notify }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EDUCATION);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_EDUCATION);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      education_level: item.education_level || "Graduation",
      degree: item.degree || "",
      specialization: item.specialization || "",
      institution: item.institution || "",
      location: item.location || "",
      start_year: item.start_year ?? "",
      end_year: item.end_year ?? "",
      grading_system: item.grading_system || "CGPA (Scale 10)",
      score: item.score || "",
      is_pursuing: Boolean(item.is_pursuing),
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.degree.trim() || !form.institution.trim()) {
      setFormError("Degree and University / College are required.");
      return;
    }
    const startYear = form.start_year !== "" ? Number(form.start_year) : null;
    const endYear = form.end_year !== "" ? Number(form.end_year) : null;
    if (startYear && endYear && endYear < startYear) {
      setFormError("Completion year cannot be earlier than start year.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        education_level: form.education_level,
        degree: form.degree.trim(),
        specialization: form.specialization.trim() || null,
        institution: form.institution.trim(),
        location: form.location.trim() || null,
        start_year: startYear,
        end_year: endYear,
        grading_system: form.grading_system || null,
        score: form.score.trim() || null,
        is_pursuing: form.is_pursuing,
      };
      if (editingId) {
        await profileService.updateSectionItem("education", editingId, payload);
        notify("success", "Education updated.");
      } else {
        await profileService.createSectionItem("education", payload);
        notify("success", "Education added.");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      setFormError(err.response?.data?.detail || "Failed to save education.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await profileService.deleteSectionItem("education", deleteTarget.id);
      setDeleteTarget(null);
      notify("success", "Education record deleted.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete record.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionCard
      id="education"
      title="Education"
      subtitle="Add your degrees, postgraduate qualifications, and schooling."
      icon={GraduationCap}
      action={<AddActionButton onClick={openAdd} label="Add Education" />}
    >
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? "Edit Education" : "Add Education"}
          </h3>
          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Education Level *
              </label>
              <select
                value={form.education_level}
                onChange={(e) =>
                  setForm((f) => ({ ...f, education_level: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="Doctorate">Doctorate / PhD</option>
                <option value="Post Graduation">Post Graduation</option>
                <option value="Graduation">Graduation / Bachelor's</option>
                <option value="Diploma">Diploma</option>
                <option value="Class XII">Class XII / Higher Secondary</option>
                <option value="Class X">Class X</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Degree / Qualification *
              </label>
              <input
                type="text"
                required
                value={form.degree}
                onChange={(e) =>
                  setForm((f) => ({ ...f, degree: e.target.value }))
                }
                placeholder="e.g. M.Sc. Electronics, B.Tech CSE"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Specialization
              </label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) =>
                  setForm((f) => ({ ...f, specialization: e.target.value }))
                }
                placeholder="e.g. Data Science / Embedded Systems"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                University / College *
              </label>
              <input
                type="text"
                required
                value={form.institution}
                onChange={(e) =>
                  setForm((f) => ({ ...f, institution: e.target.value }))
                }
                placeholder="e.g. RTM Nagpur University"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Institution Location
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) =>
                  setForm((f) => ({ ...f, location: e.target.value }))
                }
                placeholder="e.g. Nagpur, Maharashtra"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Start Year
                </label>
                <input
                  type="number"
                  min="1950"
                  max="2100"
                  value={form.start_year}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, start_year: e.target.value }))
                  }
                  placeholder="2022"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Completion Year
                </label>
                <input
                  type="number"
                  min="1950"
                  max="2100"
                  value={form.end_year}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, end_year: e.target.value }))
                  }
                  placeholder="2024"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Grading System
              </label>
              <select
                value={form.grading_system}
                onChange={(e) =>
                  setForm((f) => ({ ...f, grading_system: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="CGPA (Scale 10)">CGPA (Scale 10)</option>
                <option value="CGPA (Scale 4)">CGPA (Scale 4)</option>
                <option value="Percentage">Percentage (%)</option>
                <option value="Grade">Grade</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Percentage / CGPA
              </label>
              <input
                type="text"
                value={form.score}
                onChange={(e) =>
                  setForm((f) => ({ ...f, score: e.target.value }))
                }
                placeholder="e.g. 8.6 CGPA or 84%"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.is_pursuing}
              onChange={(e) =>
                setForm((f) => ({ ...f, is_pursuing: e.target.checked }))
              }
            />
            <span>Currently pursuing this course</span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}

      {educations.length === 0 ? (
        <EmptySectionState
          message="No education details added yet."
          actionLabel="Add Education"
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-3">
          {educations.map((ed) => (
            <div
              key={ed.id}
              className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 hover:border-blue-200 transition-colors"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {ed.degree}
                    {ed.specialization ? ` — ${ed.specialization}` : ""}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
                    {ed.education_level}
                  </span>
                  {ed.is_pursuing && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                      Pursuing
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-slate-700 mt-0.5">
                  {ed.institution}
                  {ed.location ? ` · ${ed.location}` : ""}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {ed.start_year || "?"} –{" "}
                  {ed.is_pursuing ? "Pursuing" : ed.end_year || "?"}
                  {ed.score
                    ? ` · ${ed.grading_system || "Score"}: ${ed.score}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(ed)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                  aria-label="Edit education"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(ed)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete education"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Education"
        message={`Delete "${deleteTarget?.degree}" from "${deleteTarget?.institution}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}

const EMPTY_IT_SKILL = {
  name: "",
  version: "",
  last_used_year: new Date().getFullYear(),
  experience_years: 0,
  experience_months: 0,
  proficiency: "Intermediate",
};

export function ITSkillsSectionCard({ itSkills = [], onChanged, notify }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_IT_SKILL);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_IT_SKILL);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name || "",
      version: item.version || "",
      last_used_year: item.last_used_year ?? "",
      experience_years: item.experience_years ?? 0,
      experience_months: item.experience_months ?? 0,
      proficiency: item.proficiency || "Intermediate",
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError("Technology / Software name is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        name: form.name.trim(),
        version: form.version.trim() || null,
        last_used_year:
          form.last_used_year !== "" ? Number(form.last_used_year) : null,
        experience_years: Number(form.experience_years) || 0,
        experience_months: Number(form.experience_months) || 0,
        proficiency: form.proficiency,
      };
      if (editingId) {
        await profileService.updateSectionItem("it-skills", editingId, payload);
        notify("success", "IT skill updated.");
      } else {
        await profileService.createSectionItem("it-skills", payload);
        notify("success", "IT skill added.");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      setFormError(err.response?.data?.detail || "Failed to save IT skill.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await profileService.deleteSectionItem("it-skills", deleteTarget.id);
      setDeleteTarget(null);
      notify("success", "IT skill deleted.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete IT skill.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionCard
      id="it_skills"
      title="IT Skills"
      subtitle="Specify software/technologies with version, last used year, experience, and proficiency."
      icon={Code2}
      action={<AddActionButton onClick={openAdd} label="Add IT Skill" />}
    >
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? "Edit IT Skill" : "Add IT Skill"}
          </h3>
          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Technology / Software *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="e.g. Python, SQL, Power BI"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Version (optional)
              </label>
              <input
                type="text"
                value={form.version}
                onChange={(e) =>
                  setForm((f) => ({ ...f, version: e.target.value }))
                }
                placeholder="e.g. 3.11"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Last Used Year
              </label>
              <input
                type="number"
                min="1980"
                max="2100"
                value={form.last_used_year}
                onChange={(e) =>
                  setForm((f) => ({ ...f, last_used_year: e.target.value }))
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
                min="0"
                max="60"
                value={form.experience_years}
                onChange={(e) =>
                  setForm((f) => ({ ...f, experience_years: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Experience (Months)
              </label>
              <input
                type="number"
                min="0"
                max="11"
                value={form.experience_months}
                onChange={(e) =>
                  setForm((f) => ({ ...f, experience_months: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Proficiency Level
              </label>
              <select
                value={form.proficiency}
                onChange={(e) =>
                  setForm((f) => ({ ...f, proficiency: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}

      {itSkills.length === 0 ? (
        <EmptySectionState
          message="No IT skills added yet (e.g. Python – Intermediate – 1 Year)."
          actionLabel="Add IT Skill"
          onAction={openAdd}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-2 pr-3 font-semibold">Technology</th>
                <th className="py-2 pr-3 font-semibold">Version</th>
                <th className="py-2 pr-3 font-semibold">Last Used</th>
                <th className="py-2 pr-3 font-semibold">Experience</th>
                <th className="py-2 pr-3 font-semibold">Proficiency</th>
                <th className="py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itSkills.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">
                    {item.name}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {item.version || "—"}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {item.last_used_year || "—"}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">
                    {[
                      item.experience_years > 0
                        ? `${item.experience_years} Year${item.experience_years > 1 ? "s" : ""}`
                        : null,
                      item.experience_months > 0
                        ? `${item.experience_months} Month${item.experience_months > 1 ? "s" : ""}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" ") || "0 Months"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">
                      {item.proficiency}
                    </span>
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1 text-slate-500 hover:text-blue-600"
                      aria-label="Edit IT skill"
                    >
                      <Pencil className="h-3.5 w-3.5 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="p-1 ml-1 text-slate-500 hover:text-rose-600"
                      aria-label="Delete IT skill"
                    >
                      <Trash2 className="h-3.5 w-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete IT Skill"
        message={`Remove "${deleteTarget?.name}" from IT Skills?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}

const EMPTY_PROJECT = {
  title: "",
  description: "",
  role: "",
  technologies: [],
  start_date: "",
  end_date: "",
  is_current: false,
  project_url: "",
  project_type: "Personal",
};

export function ProjectsSectionCard({ projects = [], onChanged, notify }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [previewProject, setPreviewProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_PROJECT);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      description: item.description || "",
      role: item.role || "",
      technologies: item.technologies || [],
      start_date: item.start_date || "",
      end_date: item.end_date || "",
      is_current: Boolean(item.is_current),
      project_url: item.project_url || "",
      project_type: item.project_type || "Personal",
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFormError("Project title is required.");
      return;
    }
    if (
      !form.is_current &&
      form.start_date &&
      form.end_date &&
      form.end_date < form.start_date
    ) {
      setFormError("End date cannot be earlier than start date.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim() || null,
        role: form.role.trim() || null,
        start_date: form.start_date || null,
        end_date: form.is_current ? null : form.end_date || null,
        project_url: form.project_url.trim() || null,
      };
      if (editingId) {
        await profileService.updateSectionItem("projects", editingId, payload);
        notify("success", "Project updated.");
      } else {
        await profileService.createSectionItem("projects", payload);
        notify("success", "Project added.");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      setFormError(err.response?.data?.detail || "Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await profileService.deleteSectionItem("projects", deleteTarget.id);
      setDeleteTarget(null);
      notify("success", "Project deleted.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete project.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionCard
      id="projects"
      title="Projects"
      subtitle="Showcase academic, personal, and professional projects with tech stack and links."
      icon={FolderGit2}
      action={<AddActionButton onClick={openAdd} label="Add Project" />}
    >
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? "Edit Project" : "Add Project"}
          </h3>
          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder="e.g. CareerPilot AI Job Assistant"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project Type
              </label>
              <select
                value={form.project_type}
                onChange={(e) =>
                  setForm((f) => ({ ...f, project_type: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="Academic">Academic</option>
                <option value="Personal">Personal</option>
                <option value="Professional">Professional</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project Role
              </label>
              <input
                type="text"
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value }))
                }
                placeholder="e.g. Full-Stack Developer"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project URL / GitHub URL
              </label>
              <input
                type="url"
                value={form.project_url}
                onChange={(e) =>
                  setForm((f) => ({ ...f, project_url: e.target.value }))
                }
                placeholder="https://github.com/..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, start_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                disabled={form.is_current}
                value={form.is_current ? "" : form.end_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, end_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:bg-slate-100"
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 mt-1.5">
                <input
                  type="checkbox"
                  checked={form.is_current}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      is_current: e.target.checked,
                      end_date: e.target.checked ? "" : f.end_date,
                    }))
                  }
                />
                <span>Currently working on this project</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Explain the problem, architecture, and outcomes..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Technologies / Tools Used
            </label>
            <TagInput
              values={form.technologies}
              onChange={(technologies) =>
                setForm((f) => ({ ...f, technologies }))
              }
              placeholder="e.g. FastAPI, React, PostgreSQL"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <EmptySectionState
          message="No projects showcased yet. Add projects to demonstrate hands-on skills."
          actionLabel="Add Project"
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 p-4 hover:border-blue-200 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {p.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
                      {p.project_type}
                    </span>
                    {p.is_current && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                        Ongoing
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p.role ? `Role: ${p.role} · ` : ""}
                    {p.start_date || "Start N/A"} –{" "}
                    {p.is_current ? "Present" : p.end_date || "End N/A"}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewProject(p)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    title="Preview Project"
                    aria-label="Preview project"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    aria-label="Edit project"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {p.description && (
                <p className="text-xs text-slate-600 mt-2 line-clamp-3">
                  {p.description}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {(p.technologies || []).map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                {p.project_url && (
                  <a
                    href={p.project_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    <span>View Link</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Project Preview Modal */}
      {previewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
                  {previewProject.project_type} Project
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">
                  {previewProject.title}
                </h3>
                {previewProject.role && (
                  <p className="text-xs text-slate-500">
                    Role: {previewProject.role}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewProject(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {previewProject.description || "No description provided."}
            </p>
            {previewProject.technologies?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {previewProject.technologies.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-medium"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
            {previewProject.project_url && (
              <a
                href={previewProject.project_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{previewProject.project_url}</span>
              </a>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Delete project "${deleteTarget?.title}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}
