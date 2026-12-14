import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteConversation, getConversations } from "../services/chatService.js";

export default function HistoryPage() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [error, setError] = useState("");

  const fetchConversations = useCallback(async () => {
    try {
      setError("");
      const data = await getConversations();
      setConversations(data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Failed to load conversation history."
      );
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const handleOpen = (id) => {
    navigate("/chat", { state: { conversationId: id } });
  };

  const handleDelete = async (event, id) => {
    event.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this conversation?")) {
      return;
    }

    try {
      setError("");
      await deleteConversation(id);
      setConversations((prev) => prev.filter((conv) => conv.id !== id));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Failed to delete conversation."
      );
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Conversation History</h1>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-200 overflow-hidden">
        {conversations.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-gray-500">
            No conversations found.
          </p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => handleOpen(conv.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleOpen(conv.id);
                }
              }}
              className="px-4 py-4 flex items-center justify-between gap-4 hover:bg-gray-50 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {conv.title || `Conversation #${conv.id}`}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {new Date(conv.created_at).toLocaleString()}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => handleDelete(e, conv.id)}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-red-600 hover:bg-red-50 transition-colors shrink-0"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
