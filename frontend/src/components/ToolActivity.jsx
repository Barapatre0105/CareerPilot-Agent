export default function ToolActivity({ toolsUsed = [] }) {
  if (!toolsUsed || toolsUsed.length === 0) {
    return null;
  }

  return (
    <div className="mt-2 pt-2 border-t border-gray-100 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-gray-500">Tools used:</span>
      {toolsUsed.map((tool, index) => (
        <span
          key={`${tool.tool_name}-${index}`}
          className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-medium"
        >
          {tool.tool_name}
        </span>
      ))}
    </div>
  );
}
