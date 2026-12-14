import asyncio
from collections import defaultdict
import logging
import threading
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages active WebSocket connections per user ID."""

    def __init__(self) -> None:
        self.connections: dict[int, list[WebSocket]] = defaultdict(list)
        self._lock = threading.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None

    async def connect(self, user_id: int, ws: WebSocket) -> None:
        """Accept a WebSocket connection and append it for user_id."""
        await ws.accept()
        self._loop = asyncio.get_running_loop()
        with self._lock:
            self.connections[user_id].append(ws)

    def disconnect(self, user_id: int, ws: WebSocket) -> None:
        """Remove a WebSocket connection and delete the user key when empty."""
        with self._lock:
            sockets = self.connections.get(user_id)
            if not sockets:
                return
            if ws in sockets:
                sockets.remove(ws)
            if not sockets:
                del self.connections[user_id]

    async def send(self, user_id: int, data: dict[str, Any]) -> None:
        """Send JSON data to every active socket for user_id, dropping dead sockets."""
        with self._lock:
            sockets = list(self.connections.get(user_id, []))

        if not sockets:
            return

        for ws in sockets:
            try:
                await ws.send_json(data)
            except Exception:
                logger.debug("Dropping dead WebSocket for user_id=%s", user_id)
                self.disconnect(user_id, ws)

    def send_sync(self, user_id: int, data: dict[str, Any]) -> None:
        """Schedule a WebSocket send from a synchronous background thread if loop is active."""
        with self._lock:
            has_sockets = bool(self.connections.get(user_id))
        if not has_sockets or self._loop is None or self._loop.is_closed():
            return

        try:
            asyncio.run_coroutine_threadsafe(self.send(user_id, data), self._loop)
        except Exception:
            logger.debug("Failed to schedule sync WebSocket send for user_id=%s", user_id)


manager = ConnectionManager()
