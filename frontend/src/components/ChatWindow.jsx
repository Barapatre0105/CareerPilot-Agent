import { useEffect, useRef } from "react";
import MessageBubble from "./MessageBubble.jsx";

export default function ChatWindow({ messages = [], loading = false }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.map((msg, index) => (
        <MessageBubble
          key={msg.id ?? index}
          role={msg.role}
          content={msg.content}
          toolsUsed={msg.toolsUsed}
        />
      ))}

      {loading && (
        <div className="flex justify-start">
          <div className="bg-white text-gray-500 border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-3 text-sm shadow-sm italic">
            Agent is thinking...
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
