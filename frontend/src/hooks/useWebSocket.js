import { useEffect, useRef } from "react";

const INITIAL_RETRY_MS = 1000;
const MAX_RETRY_MS = 30000;

export function buildNotificationsWsUrl(token) {
  const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
  const origin = apiBase.startsWith("http")
    ? new URL(apiBase).origin
    : window.location.origin;
  const wsOrigin = origin.replace(/^http/i, "ws");
  return `${wsOrigin}/ws/notifications?token=${encodeURIComponent(token)}`;
}

export function useWebSocket({ token, enabled = true, onMessage }) {
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!enabled || !token) {
      return undefined;
    }

    let socket = null;
    let retryTimer = null;
    let retryAttempt = 0;
    let intentionallyClosed = false;

    const connect = () => {
      if (intentionallyClosed) {
        return;
      }

      const wsUrl = buildNotificationsWsUrl(token);
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        retryAttempt = 0;
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          onMessageRef.current?.(payload);
        } catch {
          // Ignore malformed non-JSON messages.
        }
      };

      socket.onclose = (event) => {
        if (intentionallyClosed || event.code === 1008) {
          return;
        }
        const delayMs = Math.min(INITIAL_RETRY_MS * 2 ** retryAttempt, MAX_RETRY_MS);
        retryAttempt += 1;
        retryTimer = window.setTimeout(connect, delayMs);
      };
    };

    connect();

    return () => {
      intentionallyClosed = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
    };
  }, [enabled, token]);
}

export default useWebSocket;
