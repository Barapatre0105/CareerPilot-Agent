import api from "./api.js";

export async function sendMessage(message, conversationId = null) {
  const { data } = await api.post("/chat", {
    message,
    conversation_id: conversationId ?? null,
  });
  return data;
}

export async function getConversations() {
  const { data } = await api.get("/conversations");
  return data;
}

export async function getMessages(id) {
  const { data } = await api.get(`/conversations/${id}`);
  return data;
}

export async function deleteConversation(id) {
  const { data } = await api.delete(`/conversations/${id}`);
  return data;
}

export default {
  sendMessage,
  getConversations,
  getMessages,
  deleteConversation,
};
