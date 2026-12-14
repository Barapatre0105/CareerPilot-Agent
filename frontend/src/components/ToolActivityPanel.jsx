function formatInput(input) {
  if (input === null || input === undefined) {
    return "";
  }
  const raw = typeof input === "string" ? input : JSON.stringify(input);
  return raw.length > 100 ? `${raw.slice(0, 100)}...` : raw;
}

export default function ToolActivityPanel({ toolsUsed = [] }) {
  return (
    <aside className="bg-white border border-gray-200 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-900 mb-3">
        Tool Activity
      </h2>

      {!toolsUsed || toolsUsed.length === 0 ? (
        <p className="text-sm text-gray-500">No tools used</p>
      ) : (
        <ul className="space-y-3">
          {toolsUsed.map((tool, index) => {
            const inputPreview = formatInput(tool.input);
            return (
              <li
                key={`${tool.tool_name}-${index}`}
                className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">
                    {tool.tool_name}
                  </span>
                  {tool.duration_ms != null && (
                    <span className="text-gray-500">
                      {tool.duration_ms} ms
                    </span>
                  )}
                </div>
                {inputPreview && (
                  <p className="text-gray-600 break-words font-mono">
                    {inputPreview}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
