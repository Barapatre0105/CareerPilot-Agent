import { Link } from "react-router-dom";

export default function SummaryCard({ title, value, subtitle, to, accent = "rose" }) {
  const accentMap = {
    blue: "bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white",
    rose: "bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white",
    green: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white",
    amber: "bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white",
    indigo: "bg-slate-100 text-slate-700 group-hover:bg-[#0b132b] group-hover:text-white",
  };

  const content = (
    <div className="group bg-white border border-slate-100 hover:border-rose-200 rounded-2xl p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_30px_rgba(244,63,94,0.12)] transition-all text-center space-y-2">
      <div
        className={`mx-auto h-11 w-11 rounded-xl flex items-center justify-center transition-colors ${
          accentMap[accent] || accentMap.rose
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      </div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </p>
      <p className="text-2xl font-extrabold text-slate-900">{value}</p>
      {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
    </div>
  );

  return to ? (
    <Link to={to} className="block">
      {content}
    </Link>
  ) : (
    content
  );
}
