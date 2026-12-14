export default function ScoreBadge({ score, note }) {
  if (score === null || score === undefined) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
        {note || "Not enough info"}
      </span>
    );
  }

  const rounded = Math.round(score);
  let colorClass = "bg-red-50 text-red-700 border-red-200";
  if (rounded >= 70) {
    colorClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (rounded >= 40) {
    colorClass = "bg-amber-50 text-amber-700 border-amber-200";
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${colorClass}`}
    >
      {rounded}% Match
    </span>
  );
}
