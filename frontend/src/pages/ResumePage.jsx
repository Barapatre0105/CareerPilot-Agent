import { useCallback, useEffect, useState } from "react";
import Loader from "../components/Loader.jsx";
import ResumeList from "../components/ResumeList.jsx";
import SkillTagList from "../components/SkillTagList.jsx";
import * as resumeService from "../services/resumeService.js";

const ALLOWED_TYPES = [".pdf", ".docx"];
const MAX_RESUME_MB = 5;

export default function ResumePage() {
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [editedSkills, setEditedSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [savingSkills, setSavingSkills] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadResumes = useCallback(async (preferId = null) => {
    setLoading(true);
    setError("");
    try {
      const list = await resumeService.listResumes();
      setResumes(list);
      const target =
        list.find((r) => r.id === preferId) ||
        list.find((r) => r.is_active) ||
        list[0] ||
        null;
      setSelectedId(target ? target.id : null);
      setEditedSkills(target?.skills || []);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load resumes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  const selectedResume = resumes.find((r) => r.id === selectedId) || null;

  const handleSelect = (resume) => {
    setSelectedId(resume.id);
    setEditedSkills(resume.skills || []);
    setError("");
    setSuccess("");
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setSuccess("");

    const lowerName = file.name.toLowerCase();
    const hasValidExt = ALLOWED_TYPES.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setError("Unsupported file type. Please upload a PDF or DOCX resume.");
      return;
    }

    if (file.size > MAX_RESUME_MB * 1024 * 1024) {
      setError(`File is too large. Maximum allowed size is ${MAX_RESUME_MB} MB.`);
      return;
    }

    setUploading(true);
    try {
      const created = await resumeService.uploadResume(file);
      setSuccess(`Uploaded and parsed "${created.filename}".`);
      await loadResumes(created.id);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to upload resume.");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveSkills = async () => {
    if (!selectedResume) return;
    setSavingSkills(true);
    setError("");
    setSuccess("");
    try {
      const updated = await resumeService.updateResumeSkills(
        selectedResume.id,
        editedSkills
      );
      setResumes((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setEditedSkills(updated.skills || []);
      setSuccess("Resume skills updated. Match scores will refresh automatically.");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save skills.");
    } finally {
      setSavingSkills(false);
    }
  };

  const handleActivate = async (resumeId) => {
    setBusyId(resumeId);
    setError("");
    setSuccess("");
    try {
      await resumeService.activateResume(resumeId);
      setSuccess("Active resume updated.");
      await loadResumes(resumeId);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to activate resume.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (resumeId) => {
    setBusyId(resumeId);
    setError("");
    setSuccess("");
    try {
      await resumeService.deleteResume(resumeId);
      setSuccess("Resume deleted.");
      await loadResumes();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to delete resume.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Resume Analyzer</h1>
          <p className="text-sm text-gray-600">
            Upload PDF or DOCX resumes (max {MAX_RESUME_MB} MB), review extracted skills, and set your active resume.
          </p>
        </div>

        <label className="cursor-pointer inline-flex items-center px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 shadow-sm transition-colors">
          <span>{uploading ? "Uploading..." : "Upload Resume"}</span>
          <input
            type="file"
            accept=".pdf,.docx"
            disabled={uploading}
            onChange={handleUpload}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {loading ? (
        <Loader label="Loading resumes..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-sm font-semibold text-gray-900">
              Your Resumes ({resumes.length})
            </h2>
            <ResumeList
              resumes={resumes}
              selectedId={selectedId}
              onSelect={handleSelect}
              onActivate={handleActivate}
              onDelete={handleDelete}
              busyId={busyId}
            />
          </div>

          <div className="lg:col-span-7">
            {selectedResume ? (
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      {selectedResume.filename}
                    </h2>
                    <p className="text-xs text-gray-500">
                      Experience:{" "}
                      {selectedResume.experience_years != null
                        ? `${selectedResume.experience_years} years`
                        : "Not detected"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingSkills}
                    onClick={handleSaveSkills}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 disabled:opacity-50"
                  >
                    {savingSkills ? "Saving..." : "Save Skills"}
                  </button>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-600 mb-2">
                    Extracted Skills (Editable)
                  </h3>
                  <SkillTagList
                    skills={editedSkills}
                    editable
                    onChange={setEditedSkills}
                    emptyText="No skills extracted yet. Add skills below."
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
                Select or upload a resume to inspect and edit extracted skills.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
