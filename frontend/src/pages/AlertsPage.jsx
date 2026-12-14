import { useCallback, useEffect, useState } from "react";
import JobAlertForm from "../components/JobAlertForm.jsx";
import Loader from "../components/Loader.jsx";
import * as alertService from "../services/alertService.js";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await alertService.listAlerts();
      setAlerts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load job alerts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleCreate = async (payload) => {
    setSubmitting(true);
    setError("");
    try {
      const created = await alertService.createAlert(payload);
      setAlerts((prev) => [created, ...prev]);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create job alert.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (alert) => {
    setBusyId(alert.id);
    setError("");
    try {
      const updated = await alertService.updateAlert(alert.id, {
        is_active: !alert.is_active,
      });
      setAlerts((prev) =>
        prev.map((item) => (item.id === alert.id ? updated : item))
      );
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to toggle alert.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (alertId) => {
    setBusyId(alertId);
    setError("");
    try {
      await alertService.deleteAlert(alertId);
      setAlerts((prev) => prev.filter((item) => item.id !== alertId));
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to delete alert.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Job Alerts</h1>
        <p className="text-sm text-gray-600">
          Get notified automatically when newly fetched jobs exceed your match threshold.
        </p>
      </div>

      <JobAlertForm onCreate={handleCreate} submitting={submitting} />

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <Loader label="Loading job alerts..." />
      ) : alerts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
          No job alerts yet. Create one above to monitor matching openings.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="bg-[#fff5f5] hover:bg-white border border-rose-100 hover:border-rose-200 rounded-2xl p-5 shadow-sm transition-all flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-gray-900">
                    {alert.role}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                      alert.is_active
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}
                  >
                    {alert.is_active ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  Location: {alert.location || "Any"} · Min Score:{" "}
                  {alert.min_score}%
                  {alert.last_checked_at
                    ? ` · Last checked ${new Date(
                        alert.last_checked_at
                      ).toLocaleString()}`
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === alert.id}
                  onClick={() => handleToggle(alert)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {alert.is_active ? "Pause" : "Activate"}
                </button>
                <button
                  type="button"
                  disabled={busyId === alert.id}
                  onClick={() => handleDelete(alert.id)}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
