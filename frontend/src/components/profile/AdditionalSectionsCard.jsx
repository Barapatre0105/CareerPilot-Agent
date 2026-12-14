import { useState } from "react";
import { Layers, Pencil, Trash2 } from "lucide-react";
import * as profileService from "../../services/profileService.js";
import {
  AddActionButton,
  ConfirmDialog,
  EmptySectionState,
  SectionCard,
  TagInput,
} from "./ProfileUI.jsx";

const EXTRA_SECTIONS = [
  {
    key: "languages",
    dataKey: "languages",
    label: "Languages Known",
    path: "languages",
    empty: "No languages added yet.",
    fields: [
      { name: "language", label: "Language *", required: true },
      { name: "proficiency", label: "Proficiency", type: "select", options: ["Beginner", "Conversational", "Proficient", "Native"] },
      { name: "can_read", label: "Read", type: "checkbox", defaultVal: true },
      { name: "can_write", label: "Write", type: "checkbox", defaultVal: true },
      { name: "can_speak", label: "Speak", type: "checkbox", defaultVal: true },
    ],
  },
  {
    key: "internships",
    dataKey: "internships",
    label: "Internships",
    path: "internships",
    empty: "No internship details added yet.",
    fields: [
      { name: "role", label: "Role *", required: true },
      { name: "company_name", label: "Company Name *", required: true },
      { name: "location", label: "Location" },
      { name: "start_date", label: "Start Date", type: "date" },
      { name: "end_date", label: "End Date", type: "date" },
      { name: "is_current", label: "Currently interning", type: "checkbox", defaultVal: false },
      { name: "description", label: "Description", type: "textarea" },
      { name: "skills_used", label: "Skills Used", type: "tags" },
    ],
  },
  {
    key: "freelance",
    dataKey: "freelance_experiences",
    label: "Freelance",
    path: "freelance",
    empty: "No freelance experience added yet.",
    fields: [
      { name: "client_name", label: "Client Name *", required: true },
      { name: "role", label: "Role *", required: true },
      { name: "project_title", label: "Project Title" },
      { name: "start_date", label: "Start Date", type: "date" },
      { name: "end_date", label: "End Date", type: "date" },
      { name: "is_current", label: "Ongoing", type: "checkbox", defaultVal: false },
      { name: "description", label: "Description", type: "textarea" },
      { name: "skills_used", label: "Skills Used", type: "tags" },
    ],
  },
  {
    key: "volunteer",
    dataKey: "volunteer_experiences",
    label: "Volunteer",
    path: "volunteer",
    empty: "No volunteer experience added yet.",
    fields: [
      { name: "organization", label: "Organization *", required: true },
      { name: "role", label: "Role *", required: true },
      { name: "cause", label: "Cause" },
      { name: "start_date", label: "Start Date", type: "date" },
      { name: "end_date", label: "End Date", type: "date" },
      { name: "is_current", label: "Currently volunteering", type: "checkbox", defaultVal: false },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "memberships",
    dataKey: "memberships",
    label: "Memberships",
    path: "memberships",
    empty: "No professional memberships added yet.",
    fields: [
      { name: "organization", label: "Organization *", required: true },
      { name: "role_or_grade", label: "Role / Membership Grade" },
      { name: "membership_id", label: "Membership ID" },
      { name: "start_date", label: "Start Date", type: "date" },
      { name: "end_date", label: "End Date", type: "date" },
      { name: "is_active", label: "Active membership", type: "checkbox", defaultVal: true },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "references",
    dataKey: "references",
    label: "References",
    path: "references",
    empty: "No references added yet (optional).",
    fields: [
      { name: "name", label: "Reference Name *", required: true },
      { name: "designation", label: "Designation" },
      { name: "organization", label: "Organization" },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Phone" },
      { name: "relationship_type", label: "Relationship (e.g. Manager, Professor)" },
    ],
  },
  {
    key: "career_breaks",
    dataKey: "career_breaks",
    label: "Career Break",
    path: "career-breaks",
    empty: "No career break details added (optional).",
    fields: [
      { name: "reason", label: "Reason *", required: true },
      { name: "start_date", label: "Start Date", type: "date" },
      { name: "end_date", label: "End Date", type: "date" },
      { name: "is_ongoing", label: "Ongoing", type: "checkbox", defaultVal: false },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
];

export default function AdditionalSectionsCard({
  data,
  activeTab: controlledTab,
  onSelectTab,
  onChanged,
  notify,
}) {
  const [internalTab, setInternalTab] = useState("languages");
  const activeTab = controlledTab || internalTab;
  const setActiveTab = onSelectTab || setInternalTab;

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const meta =
    EXTRA_SECTIONS.find((s) => s.key === activeTab) || EXTRA_SECTIONS[0];
  const items = data?.[meta.dataKey] || [];

  const openAdd = () => {
    const empty = {};
    meta.fields.forEach((f) => {
      if (f.type === "checkbox") empty[f.name] = Boolean(f.defaultVal);
      else if (f.type === "tags") empty[f.name] = [];
      else empty[f.name] = "";
    });
    setEditingId(null);
    setForm(empty);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    const next = {};
    meta.fields.forEach((f) => {
      if (f.type === "checkbox") next[f.name] = Boolean(item[f.name]);
      else if (f.type === "tags") next[f.name] = item[f.name] || [];
      else next[f.name] = item[f.name] ?? "";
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
    for (const f of meta.fields) {
      if (f.type === "checkbox") {
        payload[f.name] = Boolean(form[f.name]);
      } else if (f.type === "tags") {
        payload[f.name] = Array.isArray(form[f.name]) ? form[f.name] : [];
      } else {
        const val = String(form[f.name] ?? "").trim();
        if (f.required && !val) {
          setFormError(`${f.label.replace(" *", "")} is required.`);
          return;
        }
        payload[f.name] = val || null;
      }
    }

    setSaving(true);
    try {
      if (editingId) {
        await profileService.updateSectionItem(meta.path, editingId, payload);
        notify("success", `${meta.label} updated.`);
      } else {
        await profileService.createSectionItem(meta.path, payload);
        notify("success", `${meta.label} added.`);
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
      await profileService.deleteSectionItem(meta.path, deleteTarget.id);
      setDeleteTarget(null);
      notify("success", `${meta.label} entry deleted.`);
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to delete entry.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionCard
      id="additional"
      title="Additional Profile Details"
      subtitle="Languages known, internships, freelance, volunteering, memberships, references, and career breaks."
      icon={Layers}
      action={<AddActionButton onClick={openAdd} label={`Add ${meta.label}`} />}
    >
      <div className="flex flex-wrap gap-1.5 mb-4 pb-3 border-b border-slate-100">
        {EXTRA_SECTIONS.map((sec) => {
          const count = (data?.[sec.dataKey] || []).length;
          const isActive = sec.key === activeTab;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => {
                setActiveTab(sec.key);
                setFormOpen(false);
                setFormError("");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
              }`}
            >
              {sec.label} ({count})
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
            {editingId ? `Edit ${meta.label}` : `Add ${meta.label}`}
          </h3>
          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {meta.fields.map((field) => {
              if (field.type === "checkbox") {
                return (
                  <label
                    key={field.name}
                    className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 pt-2"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(form[field.name])}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          [field.name]: e.target.checked,
                        }))
                      }
                    />
                    <span>{field.label}</span>
                  </label>
                );
              }
              if (field.type === "tags") {
                return (
                  <div key={field.name} className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {field.label}
                    </label>
                    <TagInput
                      values={form[field.name] || []}
                      onChange={(val) =>
                        setForm((prev) => ({ ...prev, [field.name]: val }))
                      }
                    />
                  </div>
                );
              }
              if (field.type === "textarea") {
                return (
                  <div key={field.name} className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {field.label}
                    </label>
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
                  </div>
                );
              }
              if (field.type === "select") {
                return (
                  <div key={field.name}>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {field.label}
                    </label>
                    <select
                      value={form[field.name] ?? ""}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          [field.name]: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">Select</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }
              return (
                <div key={field.name}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {field.label}
                  </label>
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
                </div>
              );
            })}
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
          message={meta.empty}
          actionLabel={`Add ${meta.label}`}
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const title =
              item.language ||
              item.role ||
              item.organization ||
              item.name ||
              item.reason;
            const subtitle = [
              item.proficiency,
              item.company_name,
              item.client_name,
              item.project_title,
              item.cause,
              item.role_or_grade,
              item.designation,
              item.relationship_type,
              item.start_date
                ? `${item.start_date} – ${
                    item.is_current || item.is_ongoing || item.is_active
                      ? "Present"
                      : item.end_date || "N/A"
                  }`
                : null,
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 hover:border-blue-200 transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <h4 className="text-sm font-bold text-slate-900">{title}</h4>
                  {subtitle && (
                    <p className="text-xs text-slate-600">{subtitle}</p>
                  )}
                  {meta.key === "languages" && (
                    <p className="text-[11px] text-slate-500">
                      {[
                        item.can_read && "Read",
                        item.can_write && "Write",
                        item.can_speak && "Speak",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {item.description && (
                    <p className="text-xs text-slate-600 pt-1">
                      {item.description}
                    </p>
                  )}
                  {item.email && (
                    <p className="text-xs text-slate-500">
                      {item.email}
                      {item.phone ? ` · ${item.phone}` : ""}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    aria-label="Edit entry"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete entry"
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
        title={`Delete ${meta.label}`}
        message="Are you sure you want to delete this entry?"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}
