import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import ChatWindow from "../components/ChatWindow.jsx";
import MessageInput from "../components/MessageInput.jsx";
import ToolActivityPanel from "../components/ToolActivityPanel.jsx";
import {
  getConversations,
  getMessages,
  sendMessage,
} from "../services/chatService.js";
import { uploadDocument } from "../services/documentService.js";
import { uploadProfileResume } from "../services/profileService.js";

export default function ChatPage() {
  const location = useLocation();
  const initialConversationId = location.state?.conversationId ?? null;

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(initialConversationId);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toolsUsed, setToolsUsed] = useState([]);

  const loadConversations = useCallback(async () => {
    try {
      const data = await getConversations();
      setConversations(data);
    } catch {
      // Handled gracefully if conversation list fails to load
    }
  }, []);

  const selectConversation = useCallback(async (id) => {
    setActiveId(id);
    setToolsUsed([]);
    try {
      const data = await getMessages(id);
      setMessages(data);
    } catch {
      setMessages([
        {
          id: Date.now(),
          role: "assistant",
          content: "Failed to load conversation messages. Please try again.",
        },
      ]);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    if (initialConversationId) {
      selectConversation(initialConversationId);
    }
  }, [initialConversationId, loadConversations, selectConversation]);

  const handleNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setToolsUsed([]);
  };

  const handleUploadFile = async (file, kind) => {
    if (kind === "resume") {
      return await uploadProfileResume(file);
    }
    return await uploadDocument(file);
  };

  const handleSend = async (text) => {
    const userMessage = {
      id: Date.now(),
      role: "user",
      content: text,
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const data = await sendMessage(text, activeId);
      const replyTools = data.tools_used || [];
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: data.answer,
          toolsUsed: replyTools,
        },
      ]);
      setActiveId(data.conversation_id);
      setToolsUsed(replyTools);
      await loadConversations();
    } catch (err) {
      const detail = err.response?.data?.detail || "Something went wrong.";
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: `Error: ${detail} Please try sending your message again.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 h-[calc(100vh-3.5rem)] grid grid-cols-1 md:grid-cols-12 gap-4">
      <aside className="md:col-span-3 bg-white border border-gray-200 rounded-xl p-3 flex flex-col overflow-hidden">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full mb-3 px-3 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 shadow-sm transition-colors"
        >
          + New chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-gray-500 px-2 py-2">
              No conversations yet.
            </p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => selectConversation(conv.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm truncate transition-colors ${
                  activeId === conv.id
                    ? "bg-rose-50 text-rose-700 font-semibold border border-rose-100"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {conv.title || `Conversation #${conv.id}`}
              </button>
            ))
          )}
        </div>
      </aside>

      <section className="md:col-span-6 bg-gray-50 border border-gray-200 rounded-xl flex flex-col overflow-hidden">
        <ChatWindow messages={messages} loading={loading} />
        <div className="p-3 border-t border-gray-200 bg-white">
          <MessageInput
            onSend={handleSend}
            onUploadFile={handleUploadFile}
            disabled={loading}
          />
        </div>
      </section>

      <div className="md:col-span-3 overflow-y-auto">
        <ToolActivityPanel toolsUsed={toolsUsed} />
      </div>
    </div>
  );
}
