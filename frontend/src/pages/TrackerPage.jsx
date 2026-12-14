import { useCallback, useEffect, useState } from "react";
import ApplicationBoard, {
  APPLICATION_STATUSES,
} from "../components/ApplicationBoard.jsx";
import Loader from "../components/Loader.jsx";
import * as applicationService from "../services/applicationService.js";

export default function TrackerPage() {
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const loadApplications = useCallback(async (status = "") => {
    setLoading(true);
    setError("");
    try {
      const data = await applicationService.listApplications(status || null);
      setApplications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications(statusFilter);
  }, [statusFilter, loadApplications]);

  const handleUpdate = async (appId, payload) => {
    setBusyId(appId);
    setError("");
    try {
      const updated = await applicationService.updateApplication(appId, payload);
      setApplications((prev) =>
        prev.map((item) => (item.id === appId ? updated : item))
      );
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to update application.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Application Tracker
          </h1>
          <p className="text-sm text-gray-600">
            Track your progress across saved, applied, interview, offer, and rejected stages.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-gray-600">
            Filter status:
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <Loader label="Loading tracked applications..." />
      ) : (
        <ApplicationBoard
          applications={applications}
          statusFilter={statusFilter}
          onUpdate={handleUpdate}
          busyId={busyId}
        />
      )}
    </div>
  );
}
