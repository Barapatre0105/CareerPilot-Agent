import { useEffect, useState } from "react";
import { AlignLeft, Award, Plus, Search, Sparkles, Type, X } from "lucide-react";
import * as profileService from "../../services/profileService.js";
import {
  ConfirmDialog,
  EditActionButton,
  EmptySectionState,
  SectionCard,
} from "./ProfileUI.jsx";

export function ResumeHeadlineCard({ headline, onSaved, notify }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(headline || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setValue(headline || "");
  }, [headline]);

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length > 250) {
      setError("Resume headline must be 250 characters or fewer.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await profileService.updateMyProfile({ headline: trimmed || null });
      setEditing(false);
      notify("success", "Resume headline updated.");
      await onSaved();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save headline.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard
      id="headline"
      title="Resume Headline"
      subtitle="A concise 1-line summary of your expertise (max 250 characters)."
      icon={Type}
      action={
        !editing && <EditActionButton onClick={() => setEditing(true)} />
      }
    >
      {editing ? (
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <textarea
              rows={2}
              maxLength={250}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder='e.g. "Electronics Postgraduate | Python Developer | SQL | Machine Learning | Data Analytics"'
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex items-center justify-between mt-1">
              <span className="text-xs text-rose-600">{error}</span>
              <span
                className={`text-xs font-medium ${
                  value.length >= 240 ? "text-amber-600" : "text-slate-500"
                }`}
              >
                {value.length}/250 characters
              </span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setValue(headline || "");
                setError("");
                setEditing(false);
              }}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
      ) : headline ? (
        <p className="text-sm text-slate-800 leading-relaxed">{headline}</p>
      ) : (
        <EmptySectionState
          message="No resume headline added yet. Add a headline to highlight your target role and top skills."
          actionLabel="Add Resume Headline"
          onAction={() => setEditing(true)}
        />
      )}
    </SectionCard>
  );
}

export function KeySkillsCard({ skills = [], onChanged, notify }) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    profileService
      .getSkillSuggestions(query)
      .then((list) => {
        if (active && Array.isArray(list)) {
          const existingLower = new Set(skills.map((s) => s.name.toLowerCase()));
          setSuggestions(list.filter((item) => !existingLower.has(item.toLowerCase())));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [editing, query, skills]);

  const handleAddSkill = async (skillName) => {
    const cleaned = skillName.trim();
    if (!cleaned) return;
    setBusy(true);
    try {
      await profileService.addSkills([cleaned]);
      setQuery("");
      notify("success", `Added skill "${cleaned}".`);
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to add skill.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await profileService.deleteSkill(deleteTarget.id);
      setDeleteTarget(null);
      notify("success", `Removed "${deleteTarget.name}".`);
      await onChanged();
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to remove skill.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard
      id="skills"
      title="Key Skills"
      subtitle="Add core technical and domain skills recruiters search for."
      icon={Award}
      action={
        <EditActionButton
          onClick={() => setEditing((v) => !v)}
          label={editing ? "Done" : "Manage Skills"}
        />
      }
    >
      {skills.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span
              key={skill.id}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold"
            >
              <span>{skill.name}</span>
              {editing && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(skill)}
                  className="text-blue-500 hover:text-rose-600 transition-colors"
                  aria-label={`Remove ${skill.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        <EmptySectionState
          message="No key skills added yet. Add skills like Python, SQL, Power BI, or FastAPI."
          actionLabel="Add Key Skills"
          onAction={() => setEditing(true)}
        />
      )}

      {editing && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddSkill(query);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search skills or type a custom skill (e.g. Python, SQL, Power BI)"
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !query.trim()}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Skill</span>
            </button>
          </form>

          {suggestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Suggested Skills (click to add)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.slice(0, 12).map((item) => (
                  <button
                    key={item}
                    type="button"
                    disabled={busy}
                    onClick={() => handleAddSkill(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50 text-xs text-slate-700 hover:text-blue-700 transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Skill"
        message={`Remove "${deleteTarget?.name}" from your Key Skills?`}
        confirmLabel="Remove"
        busy={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SectionCard>
  );
}

export function ProfileSummaryCard({ profileSummary, onSaved, notify }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(profileSummary || "");
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setValue(profileSummary || "");
  }, [profileSummary]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError("");
    try {
      const res = await profileService.generateSummary();
      setValue(res.summary || "");
      setEditing(true);
      notify(
        "success",
        res.source === "ai"
          ? "AI summary generated from your saved profile. Review and save."
          : "Summary drafted from your saved profile. Review and save."
      );
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to generate summary.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length > 1000) {
      setError("Profile summary cannot exceed 1,000 characters.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await profileService.updateMyProfile({
        profile_summary: trimmed || null,
      });
      setEditing(false);
      notify("success", "Profile summary saved.");
      await onSaved();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save summary.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard
      id="summary"
      title="Profile Summary"
      subtitle="Summarize your career highlights, domain focus, and key achievements (max 1,000 characters)."
      icon={AlignLeft}
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{generating ? "Generating..." : "AI Summary"}</span>
          </button>
          {!editing && <EditActionButton onClick={() => setEditing(true)} />}
        </div>
      }
    >
      {editing ? (
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <textarea
              rows={5}
              maxLength={1000}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Describe your background, technical skills, projects, and the roles you are targeting..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex items-center justify-between mt-1">
              <span className="text-xs text-rose-600">{error}</span>
              <span
                className={`text-xs font-medium ${
                  value.length >= 950 ? "text-amber-600" : "text-slate-500"
                }`}
              >
                {value.length}/1000 characters
              </span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setValue(profileSummary || "");
                setError("");
                setEditing(false);
              }}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Summary"}
            </button>
          </div>
        </form>
      ) : profileSummary ? (
        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {profileSummary}
        </p>
      ) : (
        <EmptySectionState
          message="No profile summary added yet. Write one or use AI Summary to draft it from your real profile data."
          actionLabel="Add Profile Summary"
          onAction={() => setEditing(true)}
        />
      )}
    </SectionCard>
  );
}
