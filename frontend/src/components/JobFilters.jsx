import { useEffect, useState } from "react";

export default function JobFilters({
  onSearch,
  loading = false,
  initialValues = {},
  variant = "hero",
}) {
  const [role, setRole] = useState(initialValues.role || "");
  const [location, setLocation] = useState(initialValues.location || "");
  const [remote, setRemote] = useState(Boolean(initialValues.remote));
  const [experience, setExperience] = useState(initialValues.experience || "");

  useEffect(() => {
    if (initialValues.role !== undefined) {
      setRole(initialValues.role || "");
    }
    if (initialValues.location !== undefined) {
      setLocation(initialValues.location || "");
    }
    if (initialValues.remote !== undefined) {
      setRemote(Boolean(initialValues.remote));
    }
    if (initialValues.experience !== undefined) {
      setExperience(initialValues.experience || "");
    }
  }, [
    initialValues.role,
    initialValues.location,
    initialValues.remote,
    initialValues.experience,
  ]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!role.trim()) return;
    onSearch({
      role: role.trim(),
      location: location.trim() || null,
      remote,
      experience: experience.trim() || null,
    });
  };

  const containerClass =
    variant === "hero"
      ? "bg-white/90 backdrop-blur-md border border-white/50 rounded-2xl p-4 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-left"
      : "bg-white border border-slate-200 rounded-2xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-left";

  return (
    <form onSubmit={handleSubmit} className={containerClass}>
      <div className="md:col-span-4">
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
          Keyword / Role *
        </label>
        <input
          type="text"
          required
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Job Title (e.g. Data Analyst)"
          className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
        />
      </div>

      <div className="md:col-span-3">
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
          Location
        </label>
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="City or State (e.g. Nagpur)"
          className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
        />
      </div>

      <div className="md:col-span-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
          Experience
        </label>
        <select
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
        >
          <option value="">Any</option>
          <option value="fresher">Fresher</option>
          <option value="junior">Junior (1-2 yrs)</option>
          <option value="mid">Mid (3-5 yrs)</option>
          <option value="senior">Senior (5+ yrs)</option>
        </select>
      </div>

      <div className="md:col-span-1 flex items-center h-10 justify-start md:justify-center">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={remote}
            onChange={(e) => setRemote(e.target.checked)}
            className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
          />
          <span>Remote</span>
        </label>
      </div>

      <div className="md:col-span-2">
        <button
          type="submit"
          disabled={loading || !role.trim()}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-rose-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-rose-500 disabled:opacity-50 shadow-md transition-colors"
        >
          <span>{loading ? "Searching..." : "Find A Job"}</span>
          {!loading && (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
              />
            </svg>
          )}
        </button>
      </div>
    </form>
  );
}
