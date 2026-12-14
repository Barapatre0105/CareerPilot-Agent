import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { TOKEN_KEY } from "../api/axiosClient.js";
import { useAuth } from "./AuthContext.jsx";
import useWebSocket from "../hooks/useWebSocket.js";
import * as notificationService from "../services/notificationService.js";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const token = user ? localStorage.getItem(TOKEN_KEY) : null;

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    setLoading(true);
    try {
      const items = await notificationService.getNotifications();
      const list = Array.isArray(items) ? items : [];
      setNotifications(list);
      setUnreadCount(list.filter((item) => !item.is_read).length);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    refreshNotifications().catch(() => {});
  }, [user, refreshNotifications]);

  const handleIncomingNotification = useCallback((incoming) => {
    if (!incoming || typeof incoming !== "object") {
      return;
    }

    setNotifications((prev) => {
      if (incoming.id != null && prev.some((item) => item.id === incoming.id)) {
        return prev;
      }
      if (!incoming.is_read) {
        setUnreadCount((count) => count + 1);
      }
      return [incoming, ...prev];
    });
  }, []);

  useWebSocket({
    token,
    enabled: Boolean(user && token),
    onMessage: handleIncomingNotification,
  });

  const markAsRead = useCallback(async (notificationId) => {
    const updated = await notificationService.markNotificationRead(notificationId);
    setNotifications((prev) => {
      const next = prev.map((item) =>
        item.id === notificationId ? { ...item, ...updated, is_read: true } : item
      );
      setUnreadCount(next.filter((item) => !item.is_read).length);
      return next;
    });
    return updated;
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refreshNotifications,
        markAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
}

export default NotificationContext;
