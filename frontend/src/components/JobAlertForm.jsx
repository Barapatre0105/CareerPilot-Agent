import { useState } from "react";

export default function JobAlertForm({ onCreate, submitting = false }) {
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [minScore, setMinScore] = useState(70);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!role.trim()) return;
    await onCreate({
      role: role.trim(),
      location: location.trim() || null,
      min_score: Number(minScore),
      is_active: true,
    });
    setRole("");
    setLocation("");
    setMinScore(70);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
    >
      <div className="md:col-span-5">
        <label className="block text-xs font-medium text-gray-700 mb-1">
          Role *
        </label>
        <input
          type="text"
          required
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="e.g. Data Analyst"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
        />
      </div>

      <div className="md:col-span-3">
        <label className="block text-xs font-medium text-gray-700 mb-1">
          Location
        </label>
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Nagpur"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
        />
      </div>

      <div className="md:col-span-2">
        <label className="block text-xs font-medium text-gray-700 mb-1">
          Min Score (0-100)
        </label>
        <input
          type="number"
          min={0}
          max={100}
          value={minScore}
          onChange={(e) => setMinScore(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
        />
      </div>

      <div className="md:col-span-2">
        <button
          type="submit"
          disabled={submitting || !role.trim()}
          className="w-full px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 disabled:opacity-50 transition-colors"
        >
          {submitting ? "Creating..." : "Create Alert"}
        </button>
      </div>
    </form>
  );
}
