import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Compass,
  ExternalLink,
  Pencil,
  Shield,
  Trash2,
  Trophy,
  User,
} from "lucide-react";
import {
  ALL_JOB_ROLES,
  DEPARTMENT_OPTIONS,
  DESIRED_EMPLOYMENT_TYPE_OPTIONS,
  DESIRED_JOB_TYPE_OPTIONS,
  INDUSTRY_OPTIONS,
  INDIAN_CITY_LOCATIONS,
  PREFERRED_SHIFT_OPTIONS,
  ROLE_CATEGORY_OPTIONS,
  getRolesForCategory,
} from "../../data/careerPreferencesOptions.js";
import * as profileService from "../../services/profileService.js";
import {
  AddActionButton,
  ConfirmDialog,
  EditActionButton,
  EmptySectionState,
  SectionCard,
} from "./ProfileUI.jsx";
import { SearchableMultiSelect, SearchableSelect } from "./SearchableSelect.jsx";

const ACCOMPLISHMENT_TABS = [
  {
    key: "certifications",
    label: "Certifications",
    path: "accomplishments/certifications",
    empty: "No certifications added yet.",
    fields: [
      { name: "name", label: "Certification Name *", required: true },
      { name: "issuing_organization", label: "Issuing Organization *", required: true },
      { name: "issue_date", label: "Issue Date", type: "date" },
      { name: "expiration_date", label: "Expiration Date (optional)", type: "date" },
      { name: "credential_id", label: "Credential ID" },
      { name: "credential_url", label: "Credential URL", type: "url" },
    ],
  },
  {
    key: "achievements",
    label: "Awards & Achievements",
    path: "accomplishments/achievements",
    empty: "No awards or achievements added yet.",
    fields: [
      { name: "title", label: "Achievement Title *", required: true },
      { name: "issuing_organization", label: "Issuing Organization" },
      { name: "date", label: "Date", type: "date" },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "publications",
    label: "Publications",
    path: "accomplishments/publications",
    empty: "No publications added yet.",
    fields: [
      { name: "title", label: "Publication Title *", required: true },
      { name: "publisher", label: "Publisher" },
      { name: "publication_date", label: "Publication Date", type: "date" },
      { name: "publication_url", label: "Publication URL", type: "url" },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "patents",
    label: "Patents",
    path: "accomplishments/patents",
    empty: "No patents added yet.",
    fields: [
      { name: "title", label: "Patent Title *", required: true },
      { name: "patent_office", label: "Patent Office" },
      { name: "application_number", label: "Application Number" },
      { name: "status", label: "Status (e.g. Filed / Published / Granted)" },
      { name: "date", label: "Date", type: "date" },
    ],
  },
  {
    key: "trainings",
    label: "Workshops & Training",
    path: "accomplishments/trainings",
    empty: "No workshops or trainings added yet.",
    fields: [
      { name: "name", label: "Training Name *", required: true },
      { name: "organization", label: "Organization" },
      { name: "duration", label: "Duration (e.g. 6 Weeks)" },
      { name: "completion_date", label: "Completion Date", type: "date" },
    ],
  },
];

export function AccomplishmentsSectionCard({
  accomplishments = {},
  onChanged,
  notify,
}) {
  const [activeTab, setActiveTab] = useState("certifications");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const tabMeta =
    ACCOMPLISHMENT_TABS.find((t) => t.key === activeTab) ||
    ACCOMPLISHMENT_TABS[0];
  const items = accomplishments[activeTab] || [];

  const openAdd = () => {
    const empty = {};
    tabMeta.fields.forEach((f) => {
      empty[f.name] = "";
    });
    setEditingId(null);
    setForm(empty);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    const next = {};
    tabMeta.fields.forEach((f) => {
      next[f.name] = item[f.name] ?? "";
    });
    setEditingId(item.id);
    setForm(next);
    setFormError("");
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    const payload = {};
    for (const f of tabMeta.fields) {
      const val = (form[f.name] ?? "").trim();
      if (f.required && !val) {
        setFormError(`${f.label.replace(" *", "")} is required.`);
        return;
      }
      payload[f.name] = val || null;
    }
    setSaving(true);
    try {
      if (editingId) {
        await profileService.updateSectionItem(tabMeta.path, editingId, payload);
        notify("success", `${tabMeta.label} entry updated.`);
      } else {
        await profileService.createSectionItem(tabMeta.path, payload);
        notify("success", `${tabMeta.label} entry added.`);
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      setFormError(err.response?.data?.detail || "Failed to save entry.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await profileService.deleteSectionItem(tabMeta.path, deleteTarget.id);
      setDeleteTarget(null);
      notify("success", "Accomplishment entry deleted.");
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete entry.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionCard
      id="accomplishments"
      title="Accomplishments"
      subtitle="Certifications, awards, publications, patents, and workshops/training."
      icon={Trophy}
      action={<AddActionButton onClick={openAdd} label={`Add ${tabMeta.label.split(" ")[0]}`} />}
    >
      {/* Subsection Tabs */}
      <div className="flex flex-wrap gap-1.5 mb-4 pb-3 border-b border-slate-100">
        {ACCOMPLISHMENT_TABS.map((tab) => {
          const count = (accomplishments[tab.key] || []).length;
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setFormOpen(false);
                setFormError("");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? `Edit ${tabMeta.label}` : `Add ${tabMeta.label}`}
          </h3>
          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tabMeta.fields.map((field) => (
              <div
                key={field.name}
                className={field.type === "textarea" ? "sm:col-span-2" : ""}
              >
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {field.label}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    rows={3}
                    value={form[field.name] ?? ""}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [field.name]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                ) : (
                  <input
                    type={field.type || "text"}
                    required={Boolean(field.required)}
                    value={form[field.name] ?? ""}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [field.name]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                )}
              </div>
            ))}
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

      {items.length === 0 ? (
        <EmptySectionState
          message={tabMeta.empty}
          actionLabel={`Add ${tabMeta.label}`}
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const title = item.name || item.title;
            const org =
              item.issuing_organization ||
              item.publisher ||
              item.patent_office ||
              item.organization;
            const dateVal =
              item.issue_date ||
              item.date ||
              item.publication_date ||
              item.completion_date;
            const urlVal = item.credential_url || item.publication_url;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 hover:border-blue-200 transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <h4 className="text-sm font-bold text-slate-900">{title}</h4>
                  {org && <p className="text-xs text-slate-700">{org}</p>}
                  <p className="text-xs text-slate-500">
                    {[
                      dateVal,
                      item.expiration_date ? `Expires ${item.expiration_date}` : null,
                      item.credential_id ? `ID: ${item.credential_id}` : null,
                      item.application_number ? `App#: ${item.application_number}` : null,
                      item.status ? `Status: ${item.status}` : null,
                      item.duration ? `Duration: ${item.duration}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {item.description && (
                    <p className="text-xs text-slate-600 pt-1">
                      {item.description}
                    </p>
                  )}
                  {urlVal && (
                    <a
                      href={urlVal}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline pt-1"
                    >
                      <span>View Credential / Link</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    aria-label="Edit accomplishment"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete accomplishment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Entry"
        message={`Delete "${deleteTarget?.name || deleteTarget?.title}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}

const PREDEFINED_INDUSTRIES = INDUSTRY_OPTIONS.filter((opt) => opt !== "Other");

const LEGACY_SHIFT_MAP = {
  Day: "Day Shift",
  Night: "Night Shift",
  Flexible: "Flexible Shift",
};

function formatApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => item?.msg || item?.message || JSON.stringify(item))
      .join(" ");
  }
  return fallback;
}

function formatSalaryValue(val) {
  if (val === null || val === undefined || val === "") return "";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return Number.isInteger(num) ? String(num) : String(num);
}

function formatSalaryRange(minVal, maxVal, legacyExpectedCtc) {
  const hasMin = minVal !== null && minVal !== undefined && minVal !== "";
  const hasMax = maxVal !== null && maxVal !== undefined && maxVal !== "";
  if (hasMin && hasMax) {
    return `${formatSalaryValue(minVal)} LPA - ${formatSalaryValue(maxVal)} LPA`;
  }
  if (hasMin) return `Min ${formatSalaryValue(minVal)} LPA`;
  if (hasMax) return `Up to ${formatSalaryValue(maxVal)} LPA`;
  return legacyExpectedCtc || "";
}

function buildCareerPreferenceForm(preferences = {}) {
  const rawIndustry =
    preferences.current_industry || preferences.preferred_industry || "";
  const isKnownIndustry = PREDEFINED_INDUSTRIES.includes(rawIndustry);

  const preferredRoles =
    Array.isArray(preferences.preferred_job_roles) &&
    preferences.preferred_job_roles.length > 0
      ? preferences.preferred_job_roles.slice(0, 3)
      : preferences.desired_job_role
      ? [preferences.desired_job_role]
      : [];

  const preferredLocations =
    Array.isArray(preferences.preferred_work_locations) &&
    preferences.preferred_work_locations.length > 0
      ? preferences.preferred_work_locations.slice(0, 10)
      : preferences.preferred_work_location
      ? preferences.preferred_work_location
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];

  const rawShift = preferences.preferred_shift || "";
  const normalizedShift = LEGACY_SHIFT_MAP[rawShift] || rawShift;

  return {
    current_industry: rawIndustry
      ? isKnownIndustry
        ? rawIndustry
        : "Other"
      : "",
    custom_industry: rawIndustry && !isKnownIndustry ? rawIndustry : "",
    department: preferences.department || "",
    role_category: preferences.role_category || "",
    job_role: preferences.job_role || preferences.desired_job_role || "",
    desired_job_type: preferences.desired_job_type || "",
    desired_employment_type:
      preferences.desired_employment_type ||
      preferences.preferred_employment_type ||
      "",
    preferred_job_roles: preferredRoles,
    preferred_work_locations: preferredLocations,
    preferred_salary_min:
      preferences.preferred_salary_min !== null &&
      preferences.preferred_salary_min !== undefined
        ? String(preferences.preferred_salary_min)
        : "",
    preferred_salary_max:
      preferences.preferred_salary_max !== null &&
      preferences.preferred_salary_max !== undefined
        ? String(preferences.preferred_salary_max)
        : "",
    preferred_shift: normalizedShift,
    work_mode: preferences.work_mode || "",
    notice_period: preferences.notice_period || "",
    career_level: preferences.career_level || "",
    willing_to_relocate: Boolean(preferences.willing_to_relocate),
  };
}

export function CareerPreferencesCard({
  preferences = {},
  onChanged,
  notify,
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => buildCareerPreferenceForm(preferences));
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!editing) {
      setForm(buildCareerPreferenceForm(preferences));
      setFieldErrors({});
      setFormError("");
    }
  }, [preferences, editing]);

  const roleOptions = useMemo(() => {
    const scoped = getRolesForCategory(form.role_category);
    if (form.job_role && !scoped.includes(form.job_role)) {
      return [form.job_role, ...scoped];
    }
    return scoped;
  }, [form.role_category, form.job_role]);

  const clearFieldError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleRoleCategoryChange = (nextCategory) => {
    const nextCategoryRoles = getRolesForCategory(nextCategory);
    setForm((prev) => ({
      ...prev,
      role_category: nextCategory,
      job_role:
        prev.job_role && nextCategoryRoles.includes(prev.job_role)
          ? prev.job_role
          : "",
    }));
    clearFieldError("role_category");
    clearFieldError("job_role");
  };

  const validateForm = () => {
    const errors = {};
    const resolvedIndustry =
      form.current_industry === "Other"
        ? form.custom_industry.trim()
        : (form.current_industry || "").trim();

    if (!form.current_industry) {
      errors.current_industry = "Please select your current industry.";
    } else if (form.current_industry === "Other" && !resolvedIndustry) {
      errors.custom_industry = "Please enter your current industry.";
    }

    if (!form.department) {
      errors.department = "Please select your department.";
    }
    if (!form.role_category) {
      errors.role_category = "Please select a role category.";
    }
    if (!form.job_role) {
      errors.job_role = "Please select your job role.";
    }
    if (!form.desired_job_type) {
      errors.desired_job_type = "Please select desired job type.";
    }
    if (!form.desired_employment_type) {
      errors.desired_employment_type = "Please select desired employment type.";
    }
    if (!form.preferred_job_roles || form.preferred_job_roles.length === 0) {
      errors.preferred_job_roles = "Select at least 1 preferred job role (max 3).";
    } else if (form.preferred_job_roles.length > 3) {
      errors.preferred_job_roles = "You can select up to 3 preferred job roles.";
    }
    if (
      !form.preferred_work_locations ||
      form.preferred_work_locations.length === 0
    ) {
      errors.preferred_work_locations =
        "Select at least 1 preferred work location (max 10).";
    } else if (form.preferred_work_locations.length > 10) {
      errors.preferred_work_locations =
        "You can select up to 10 preferred work locations.";
    }

    const minRaw = String(form.preferred_salary_min ?? "").trim();
    const maxRaw = String(form.preferred_salary_max ?? "").trim();
    const minVal = minRaw === "" ? NaN : Number(minRaw);
    const maxVal = maxRaw === "" ? NaN : Number(maxRaw);

    if (minRaw === "" || Number.isNaN(minVal) || minVal < 0 || minVal > 500) {
      errors.preferred_salary_min = "Enter a valid minimum CTC (0 - 500 LPA).";
    }
    if (maxRaw === "" || Number.isNaN(maxVal) || maxVal < 0 || maxVal > 500) {
      errors.preferred_salary_max = "Enter a valid maximum CTC (0 - 500 LPA).";
    }
    if (
      !errors.preferred_salary_min &&
      !errors.preferred_salary_max &&
      minVal > maxVal
    ) {
      errors.preferred_salary_min =
        "Minimum salary cannot exceed maximum salary.";
    }

    if (!form.preferred_shift) {
      errors.preferred_shift = "Please select your preferred shift.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError("Please fix the highlighted fields before saving.");
      return null;
    }

    setFormError("");
    return {
      current_industry: resolvedIndustry,
      department: form.department,
      role_category: form.role_category,
      job_role: form.job_role,
      desired_job_type: form.desired_job_type,
      desired_employment_type: form.desired_employment_type,
      preferred_job_roles: form.preferred_job_roles.slice(0, 3),
      preferred_work_locations: form.preferred_work_locations.slice(0, 10),
      preferred_salary_min: minVal,
      preferred_salary_max: maxVal,
      preferred_shift: form.preferred_shift,
      work_mode: form.work_mode || null,
      notice_period: form.notice_period.trim() || null,
      career_level: form.career_level || null,
      willing_to_relocate: Boolean(form.willing_to_relocate),
    };
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = validateForm();
    if (!payload) return;

    setSaving(true);
    setFormError("");
    try {
      await profileService.upsertCareerPreferences(payload);
      setEditing(false);
      notify("success", "Career preferences saved.");
      await onChanged();
    } catch (err) {
      const msg = formatApiError(err, "Failed to save preferences.");
      setFormError(msg);
      notify("error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm(buildCareerPreferenceForm(preferences));
    setFieldErrors({});
    setFormError("");
    setEditing(false);
  };

  const displayIndustry =
    preferences.current_industry || preferences.preferred_industry;
  const displayJobRole = preferences.job_role || preferences.desired_job_role;
  const displayEmploymentType =
    preferences.desired_employment_type ||
    preferences.preferred_employment_type;
  const displayPreferredRoles =
    Array.isArray(preferences.preferred_job_roles) &&
    preferences.preferred_job_roles.length > 0
      ? preferences.preferred_job_roles
      : preferences.desired_job_role
      ? [preferences.desired_job_role]
      : [];
  const displayLocations =
    Array.isArray(preferences.preferred_work_locations) &&
    preferences.preferred_work_locations.length > 0
      ? preferences.preferred_work_locations
      : preferences.preferred_work_location
      ? preferences.preferred_work_location
          .split(",")
          .map((loc) => loc.trim())
          .filter(Boolean)
      : [];
  const displaySalary = formatSalaryRange(
    preferences.preferred_salary_min,
    preferences.preferred_salary_max,
    preferences.expected_ctc
  );
  const displayShift =
    LEGACY_SHIFT_MAP[preferences.preferred_shift] ||
    preferences.preferred_shift;

  const hasAdditionalPreferences = Boolean(
    preferences.work_mode ||
      preferences.notice_period ||
      preferences.career_level ||
      preferences.willing_to_relocate
  );

  return (
    <SectionCard
      id="career_preferences"
      title="Career Preferences"
      subtitle="Define your current classification, preferred job roles, locations, salary range (LPA), and shift."
      icon={Compass}
      action={
        !editing && <EditActionButton onClick={() => setEditing(true)} />
      }
    >
      {editing ? (
        <form onSubmit={handleSave} className="space-y-6" noValidate>
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {/* Group 1: Professional Information */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3.5">
            <div className="border-b border-slate-200/70 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                Professional Information
              </h3>
              <p className="text-xs text-slate-500">
                Your current industry, department, role category, and primary job role.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor="cp-current-industry"
                  className="block text-xs font-medium text-slate-700"
                >
                  Current Industry <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  id="cp-current-industry"
                  value={form.current_industry}
                  onChange={(val) => {
                    setForm((prev) => ({
                      ...prev,
                      current_industry: val,
                      custom_industry:
                        val === "Other" ? prev.custom_industry : "",
                    }));
                    clearFieldError("current_industry");
                    clearFieldError("custom_industry");
                  }}
                  options={INDUSTRY_OPTIONS}
                  placeholder="Select current industry"
                  searchPlaceholder="Search industry..."
                  error={Boolean(fieldErrors.current_industry)}
                />
                {fieldErrors.current_industry && (
                  <p className="text-xs text-rose-600">
                    {fieldErrors.current_industry}
                  </p>
                )}

                {form.current_industry === "Other" && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={form.custom_industry}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          custom_industry: e.target.value,
                        }));
                        clearFieldError("custom_industry");
                      }}
                      placeholder="Enter your industry name"
                      className={`w-full h-[38px] rounded-lg border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                        fieldErrors.custom_industry
                          ? "border-rose-400 focus:border-rose-500"
                          : "border-slate-300 focus:border-blue-500"
                      }`}
                    />
                    {fieldErrors.custom_industry && (
                      <p className="text-xs text-rose-600 mt-1">
                        {fieldErrors.custom_industry}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="cp-department"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Department <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  id="cp-department"
                  value={form.department}
                  onChange={(val) => {
                    setForm((prev) => ({ ...prev, department: val }));
                    clearFieldError("department");
                  }}
                  options={DEPARTMENT_OPTIONS}
                  placeholder="Select department"
                  searchPlaceholder="Search department..."
                  error={Boolean(fieldErrors.department)}
                />
                {fieldErrors.department && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.department}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cp-role-category"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Role Category <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  id="cp-role-category"
                  value={form.role_category}
                  onChange={handleRoleCategoryChange}
                  options={ROLE_CATEGORY_OPTIONS}
                  placeholder="Select role category"
                  searchPlaceholder="Search role category..."
                  error={Boolean(fieldErrors.role_category)}
                />
                {fieldErrors.role_category && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.role_category}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cp-job-role"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Job Role <span className="text-rose-500">*</span>
                  {form.role_category && (
                    <span className="ml-1.5 text-[11px] font-normal text-blue-600">
                      (Filtered for {form.role_category})
                    </span>
                  )}
                </label>
                <SearchableSelect
                  id="cp-job-role"
                  value={form.job_role}
                  onChange={(val) => {
                    setForm((prev) => ({ ...prev, job_role: val }));
                    clearFieldError("job_role");
                  }}
                  options={roleOptions}
                  placeholder={
                    form.role_category
                      ? `Select role in ${form.role_category}`
                      : "Select job role"
                  }
                  searchPlaceholder="Search job role..."
                  allowCustom
                  error={Boolean(fieldErrors.job_role)}
                />
                {fieldErrors.job_role && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.job_role}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Group 2: Job Preferences */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3.5">
            <div className="border-b border-slate-200/70 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                Job Preferences
              </h3>
              <p className="text-xs text-slate-500">
                Choose your job type, employment type, up to 3 preferred roles, and up to 10 work locations.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cp-desired-job-type"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Desired Job Type <span className="text-rose-500">*</span>
                </label>
                <select
                  id="cp-desired-job-type"
                  value={form.desired_job_type}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      desired_job_type: e.target.value,
                    }));
                    clearFieldError("desired_job_type");
                  }}
                  className={`w-full h-[38px] rounded-lg border bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                    fieldErrors.desired_job_type
                      ? "border-rose-400 focus:border-rose-500"
                      : "border-slate-300 focus:border-blue-500"
                  }`}
                >
                  <option value="">Select job type</option>
                  {DESIRED_JOB_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {fieldErrors.desired_job_type && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.desired_job_type}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cp-desired-employment-type"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Desired Employment Type{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  id="cp-desired-employment-type"
                  value={form.desired_employment_type}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      desired_employment_type: e.target.value,
                    }));
                    clearFieldError("desired_employment_type");
                  }}
                  className={`w-full h-[38px] rounded-lg border bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                    fieldErrors.desired_employment_type
                      ? "border-rose-400 focus:border-rose-500"
                      : "border-slate-300 focus:border-blue-500"
                  }`}
                >
                  <option value="">Select employment type</option>
                  {DESIRED_EMPLOYMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {fieldErrors.desired_employment_type && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.desired_employment_type}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cp-preferred-job-roles"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Preferred Job Role (Max 3){" "}
                  <span className="text-rose-500">*</span>
                </label>
                <SearchableMultiSelect
                  id="cp-preferred-job-roles"
                  values={form.preferred_job_roles}
                  onChange={(nextRoles) => {
                    setForm((prev) => ({
                      ...prev,
                      preferred_job_roles: nextRoles,
                    }));
                    clearFieldError("preferred_job_roles");
                  }}
                  options={ALL_JOB_ROLES}
                  maxItems={3}
                  itemLabel="preferred job roles"
                  placeholder="Select up to 3 preferred roles"
                  searchPlaceholder="Search job roles..."
                  allowCustom
                  error={Boolean(fieldErrors.preferred_job_roles)}
                />
                {fieldErrors.preferred_job_roles && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.preferred_job_roles}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cp-preferred-work-locations"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Preferred Work Location (Max 10){" "}
                  <span className="text-rose-500">*</span>
                </label>
                <SearchableMultiSelect
                  id="cp-preferred-work-locations"
                  values={form.preferred_work_locations}
                  onChange={(nextLocs) => {
                    setForm((prev) => ({
                      ...prev,
                      preferred_work_locations: nextLocs,
                    }));
                    clearFieldError("preferred_work_locations");
                  }}
                  options={INDIAN_CITY_LOCATIONS}
                  maxItems={10}
                  itemLabel="locations"
                  placeholder="Select up to 10 preferred cities"
                  searchPlaceholder="Search Indian cities or type custom..."
                  allowCustom
                  error={Boolean(fieldErrors.preferred_work_locations)}
                />
                {fieldErrors.preferred_work_locations && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.preferred_work_locations}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Group 3: Salary & Shift Preferences */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3.5">
            <div className="border-b border-slate-200/70 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                Salary &amp; Shift Preferences
              </h3>
              <p className="text-xs text-slate-500">
                Expected annual CTC range in Lakhs Per Annum (LPA) and preferred work shift.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Annual Salary (CTC in LPA){" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="relative">
                      <input
                        id="cp-salary-min"
                        type="number"
                        step="0.5"
                        min="0"
                        max="500"
                        value={form.preferred_salary_min}
                        onChange={(e) => {
                          setForm((prev) => ({
                            ...prev,
                            preferred_salary_min: e.target.value,
                          }));
                          clearFieldError("preferred_salary_min");
                        }}
                        placeholder="Min (e.g. 4)"
                        className={`w-full h-[38px] rounded-lg border bg-white pl-3 pr-11 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                          fieldErrors.preferred_salary_min
                            ? "border-rose-400 focus:border-rose-500"
                            : "border-slate-300 focus:border-blue-500"
                        }`}
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500">
                        LPA
                      </span>
                    </div>
                    {fieldErrors.preferred_salary_min && (
                      <p className="text-xs text-rose-600 mt-1">
                        {fieldErrors.preferred_salary_min}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="relative">
                      <input
                        id="cp-salary-max"
                        type="number"
                        step="0.5"
                        min="0"
                        max="500"
                        value={form.preferred_salary_max}
                        onChange={(e) => {
                          setForm((prev) => ({
                            ...prev,
                            preferred_salary_max: e.target.value,
                          }));
                          clearFieldError("preferred_salary_max");
                          clearFieldError("preferred_salary_min");
                        }}
                        placeholder="Max (e.g. 6)"
                        className={`w-full h-[38px] rounded-lg border bg-white pl-3 pr-11 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                          fieldErrors.preferred_salary_max
                            ? "border-rose-400 focus:border-rose-500"
                            : "border-slate-300 focus:border-blue-500"
                        }`}
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500">
                        LPA
                      </span>
                    </div>
                    {fieldErrors.preferred_salary_max && (
                      <p className="text-xs text-rose-600 mt-1">
                        {fieldErrors.preferred_salary_max}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cp-preferred-shift"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Preferred Shift <span className="text-rose-500">*</span>
                </label>
                <select
                  id="cp-preferred-shift"
                  value={form.preferred_shift}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      preferred_shift: e.target.value,
                    }));
                    clearFieldError("preferred_shift");
                  }}
                  className={`w-full h-[38px] rounded-lg border bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                    fieldErrors.preferred_shift
                      ? "border-rose-400 focus:border-rose-500"
                      : "border-slate-300 focus:border-blue-500"
                  }`}
                >
                  <option value="">Select preferred shift</option>
                  {PREFERRED_SHIFT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {fieldErrors.preferred_shift && (
                  <p className="text-xs text-rose-600 mt-1">
                    {fieldErrors.preferred_shift}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Preserved Additional Availability Preferences (Optional) */}
          <div className="rounded-xl border border-slate-200/70 bg-white p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Work Mode &amp; Availability (Optional)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Mode
                </label>
                <select
                  value={form.work_mode || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, work_mode: e.target.value }))
                  }
                  className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Select</option>
                  <option value="Work from Office">Work from Office</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Remote">Remote</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notice Period
                </label>
                <input
                  type="text"
                  value={form.notice_period || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      notice_period: e.target.value,
                    }))
                  }
                  placeholder="e.g. Immediate / 15 Days / 1 Month"
                  className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Career Level
                </label>
                <select
                  value={form.career_level || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      career_level: e.target.value,
                    }))
                  }
                  className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Select</option>
                  <option value="Fresher">Fresher</option>
                  <option value="Entry Level">Entry Level</option>
                  <option value="Mid Level">Mid Level</option>
                  <option value="Senior">Senior</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.willing_to_relocate)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        willing_to_relocate: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Willing to relocate</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5 text-xs">
          {/* Group 1 Summary */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
              Professional Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ["Current Industry", displayIndustry],
                ["Department", preferences.department],
                ["Role Category", preferences.role_category],
                ["Job Role", displayJobRole],
              ].map(([label, val]) => (
                <div key={label} className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                  <p className="text-slate-500">{label}</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {val || "Not specified"}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Group 2 Summary */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
              Job Preferences
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                <p className="text-slate-500">Desired Job Type</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {preferences.desired_job_type || "Not specified"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                <p className="text-slate-500">Desired Employment Type</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {displayEmploymentType || "Not specified"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-slate-500">Preferred Job Role</p>
                  <span className="text-[11px] font-semibold text-blue-600">
                    {displayPreferredRoles.length}/3
                  </span>
                </div>
                {displayPreferredRoles.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {displayPreferredRoles.map((role) => (
                      <span
                        key={role}
                        className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="font-semibold text-slate-900 mt-0.5">
                    Not specified
                  </p>
                )}
              </div>
              <div className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-slate-500">Preferred Work Location</p>
                  <span className="text-[11px] font-semibold text-blue-600">
                    {displayLocations.length}/10
                  </span>
                </div>
                {displayLocations.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {displayLocations.map((loc) => (
                      <span
                        key={loc}
                        className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium"
                      >
                        {loc}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="font-semibold text-slate-900 mt-0.5">
                    Not specified
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Group 3 Summary */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
              Salary &amp; Shift Preferences
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                <p className="text-slate-500">Preferred Annual Salary (CTC)</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {displaySalary || "Not specified"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                <p className="text-slate-500">Preferred Shift</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {displayShift || "Not specified"}
                </p>
              </div>
            </div>
          </div>

          {hasAdditionalPreferences && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Work Mode &amp; Availability
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ["Work Mode", preferences.work_mode],
                  ["Notice Period", preferences.notice_period],
                  ["Career Level", preferences.career_level],
                  [
                    "Willing to Relocate",
                    preferences.willing_to_relocate ? "Yes" : "No",
                  ],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-lg bg-slate-50/80 px-3 py-2.5">
                    <p className="text-slate-500">{label}</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {val || "Not specified"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}

export function PersonalDetailsCard({
  details = {},
  languages = [],
  onChanged,
  notify,
  onJumpToLanguages,
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      full_name: details.full_name || "",
      email: details.email || "",
      mobile: details.mobile || "",
      date_of_birth: details.date_of_birth || "",
      gender: details.gender || "",
      current_city: details.current_city || "",
      state: details.state || "",
      country: details.country || "",
      pincode: details.pincode || "",
      linkedin_url: details.linkedin_url || "",
      github_url: details.github_url || "",
      portfolio_url: details.portfolio_url || "",
      show_contact_to_recruiters: Boolean(details.show_contact_to_recruiters),
      show_dob_gender: Boolean(details.show_dob_gender),
    });
  }, [details]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await profileService.upsertPersonalDetails({
        ...form,
        full_name: form.full_name.trim() || null,
        email: form.email.trim() || null,
        mobile: form.mobile.trim() || null,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || null,
        current_city: form.current_city.trim() || null,
        state: form.state.trim() || null,
        country: form.country.trim() || null,
        pincode: form.pincode.trim() || null,
        linkedin_url: form.linkedin_url.trim() || null,
        github_url: form.github_url.trim() || null,
        portfolio_url: form.portfolio_url.trim() || null,
      });
      setEditing(false);
      notify("success", "Personal details saved.");
      await onChanged();
    } catch (err) {
      notify(
        "error",
        err.response?.data?.detail || "Failed to save personal details."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard
      id="personal_details"
      title="Personal Details"
      subtitle="Contact info, address, social profiles, and privacy controls for sensitive personal information."
      icon={User}
      action={!editing && <EditActionButton onClick={() => setEditing(true)} />}
    >
      {editing ? (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={form.full_name || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, full_name: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={form.email || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                value={form.mobile || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, mobile: e.target.value }))
                }
                placeholder="+91 9876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date of Birth (optional)
              </label>
              <input
                type="date"
                value={form.date_of_birth || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, date_of_birth: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Gender (optional)
              </label>
              <select
                value={form.gender || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, gender: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">Prefer not to say</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current City
              </label>
              <input
                type="text"
                value={form.current_city || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, current_city: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                State
              </label>
              <input
                type="text"
                value={form.state || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, state: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Country
              </label>
              <input
                type="text"
                value={form.country || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, country: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pincode
              </label>
              <input
                type="text"
                value={form.pincode || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, pincode: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                LinkedIn Profile URL
              </label>
              <input
                type="url"
                value={form.linkedin_url || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, linkedin_url: e.target.value }))
                }
                placeholder="https://linkedin.com/in/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GitHub Profile URL
              </label>
              <input
                type="url"
                value={form.github_url || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, github_url: e.target.value }))
                }
                placeholder="https://github.com/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Portfolio Website
              </label>
              <input
                type="url"
                value={form.portfolio_url || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, portfolio_url: e.target.value }))
                }
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Shield className="h-4 w-4 text-blue-600" />
              <span>Privacy & Visibility Controls</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.show_contact_to_recruiters)}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    show_contact_to_recruiters: e.target.checked,
                  }))
                }
              />
              <span>Show email and mobile number in public recruiter preview</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.show_dob_gender)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, show_dob_gender: e.target.checked }))
                }
              />
              <span>Show Date of Birth and Gender in recruiter preview</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Personal Details"}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              ["Full Name", details.full_name],
              ["Email", details.email],
              ["Mobile", details.mobile],
              ["Date of Birth", details.date_of_birth],
              ["Gender", details.gender],
              [
                "Location",
                [details.current_city, details.state, details.country, details.pincode]
                  .filter(Boolean)
                  .join(", "),
              ],
            ].map(([label, val]) => (
              <div key={label} className="rounded-lg bg-slate-50/80 px-3 py-2">
                <p className="text-slate-500">{label}</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {val || "Not specified"}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap gap-3">
              {details.linkedin_url && (
                <a
                  href={details.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 font-semibold hover:underline"
                >
                  LinkedIn
                </a>
              )}
              {details.github_url && (
                <a
                  href={details.github_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 font-semibold hover:underline"
                >
                  GitHub
                </a>
              )}
              {details.portfolio_url && (
                <a
                  href={details.portfolio_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 font-semibold hover:underline"
                >
                  Portfolio
                </a>
              )}
            </div>
            <div className="flex items-center gap-3 text-slate-500">
              <span>
                Languages:{" "}
                <strong className="text-slate-700">
                  {languages.length > 0
                    ? languages.map((l) => l.language).join(", ")
                    : "None"}
                </strong>
              </span>
              {onJumpToLanguages && (
                <button
                  type="button"
                  onClick={onJumpToLanguages}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  Manage
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
