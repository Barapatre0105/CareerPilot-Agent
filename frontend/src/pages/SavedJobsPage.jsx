import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Loader from "../components/Loader.jsx";
import * as applicationService from "../services/applicationService.js";
import * as jobService from "../services/jobService.js";

export default function SavedJobsPage() {
  const navigate = useNavigate();
  const [savedJobs, setSavedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await jobService.getSavedJobs();
      setSavedJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load saved jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const handleUnsave = async (jobId) => {
    setBusyJobId(jobId);
    setError("");
    setMessage("");
    try {
      await jobService.unsaveJob(jobId);
      setSavedJobs((prev) => prev.filter((item) => item.job_id !== jobId));
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to remove saved job.");
    } finally {
      setBusyJobId(null);
    }
  };

  const handleTrack = async (jobId) => {
    setBusyJobId(jobId);
    setError("");
    setMessage("");
    try {
      await applicationService.createApplication({
        job_id: jobId,
        status: "saved",
      });
      setMessage("Added to Application Tracker.");
      navigate("/tracker");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to track job.");
    } finally {
      setBusyJobId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Saved Jobs</h1>
        <p className="text-sm text-gray-600">
          Review your bookmarked opportunities and move them into your Application Tracker.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {loading ? (
        <Loader label="Loading saved jobs..." />
      ) : savedJobs.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
          No saved jobs yet. Search jobs and click Save Job to bookmark listings here.
        </div>
      ) : (
        <div className="space-y-3">
          {savedJobs.map((item) => {
            const job = item.job;
            return (
              <div
                key={item.id}
                className="bg-[#fff5f5] hover:bg-white border border-rose-100 hover:border-rose-200 rounded-2xl p-5 shadow-sm transition-all flex flex-wrap items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-gray-900">
                    {job?.title || `Job #${item.job_id}`}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {job?.company || "Unknown Company"}
                    {job?.location ? ` · ${job.location}` : ""}
                  </p>
                  {job?.salary_text && (
                    <p className="text-xs text-emerald-700 font-medium mt-0.5">
                      Salary: {job.salary_text}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {job?.apply_url && (
                    <a
                      href={job.apply_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Apply Link
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={busyJobId === item.job_id}
                    onClick={() => handleTrack(item.job_id)}
                    className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 disabled:opacity-50"
                  >
                    Track
                  </button>
                  <button
                    type="button"
                    disabled={busyJobId === item.job_id}
                    onClick={() => handleUnsave(item.job_id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100 disabled:opacity-50"
                  >
                    Unsave
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
