import { useState } from "react";

export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "interview",
  "offer",
  "rejected",
];

const STATUS_LABELS = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

function ApplicationCard({ app, onUpdate, busy }) {
  const [notes, setNotes] = useState(app.notes || "");
  const [editingNotes, setEditingNotes] = useState(false);

  const handleSaveNotes = async () => {
    await onUpdate(app.id, { notes });
    setEditingNotes(false);
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm space-y-2">
      <div>
        <p className="text-sm font-semibold text-gray-900">
          {app.job?.title || `Job #${app.job_id}`}
        </p>
        <p className="text-xs text-gray-600">
          {app.job?.company || "Unknown Company"}
          {app.job?.location ? ` · ${app.job.location}` : ""}
        </p>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-gray-500 mb-1">
          Status
        </label>
        <select
          value={app.status}
          disabled={busy}
          onChange={(e) => onUpdate(app.id, { status: e.target.value })}
          className="w-full rounded-md border border-gray-300 px-2 py-1 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          {APPLICATION_STATUSES.map((statusValue) => (
            <option key={statusValue} value={statusValue}>
              {STATUS_LABELS[statusValue]}
            </option>
          ))}
        </select>
      </div>

      <div>
        {editingNotes ? (
          <div className="space-y-1.5">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add interview or application notes..."
              className="w-full rounded-md border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <div className="flex gap-1.5 justify-end">
              <button
                type="button"
                onClick={() => {
                  setNotes(app.notes || "");
                  setEditingNotes(false);
                }}
                className="px-2 py-1 rounded text-xs text-gray-600 hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveNotes}
                className="px-2 py-1 rounded bg-rose-600 text-white text-xs hover:bg-rose-500 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingNotes(true)}
            className="w-full text-left text-xs text-gray-600 hover:text-gray-900 bg-gray-50 rounded px-2 py-1.5 border border-gray-100"
          >
            {app.notes ? app.notes : "Click to add notes..."}
          </button>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-gray-400">
        <span>
          {app.applied_at
            ? `Applied ${new Date(app.applied_at).toLocaleDateString()}`
            : `Updated ${new Date(app.updated_at).toLocaleDateString()}`}
        </span>
        {app.job?.apply_url && (
          <a
            href={app.job.apply_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-rose-600 font-medium hover:underline"
          >
            Job Link
          </a>
        )}
      </div>
    </div>
  );
}

export default function ApplicationBoard({
  applications = [],
  statusFilter = "",
  onUpdate,
  busyId = null,
}) {
  const visibleStatuses = statusFilter
    ? APPLICATION_STATUSES.filter((s) => s === statusFilter)
    : APPLICATION_STATUSES;

  return (
    <div
      className={`grid grid-cols-1 gap-4 ${
        visibleStatuses.length === 1 ? "md:grid-cols-1" : "md:grid-cols-5"
      }`}
    >
      {visibleStatuses.map((colStatus) => {
        const columnItems = applications.filter((a) => a.status === colStatus);
        return (
          <section
            key={colStatus}
            className="bg-[#fff5f5]/70 border border-rose-100 rounded-2xl p-3.5 flex flex-col gap-2.5 min-h-[16rem]"
          >
            <header className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                {STATUS_LABELS[colStatus]}
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700">
                {columnItems.length}
              </span>
            </header>

            {columnItems.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">No items</p>
            ) : (
              columnItems.map((app) => (
                <ApplicationCard
                  key={app.id}
                  app={app}
                  onUpdate={onUpdate}
                  busy={busyId === app.id}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
