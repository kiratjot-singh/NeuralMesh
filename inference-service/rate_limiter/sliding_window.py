import time
import threading
from collections import deque, defaultdict
from typing import Dict, Optional

class SlidingWindowLimiter:
    """
    Per-client Sliding Window Rate Limiter.
    Tracks client request timestamps within a rolling window to prevent abusive traffic.
    """
    def __init__(self, window_seconds: float = 60.0, max_requests: int = 30):
        """
        :param window_seconds: Duration of the rolling window in seconds.
        :param max_requests: Maximum allowed requests per client per window.
        """
        self.window_seconds = float(window_seconds)
        self.max_requests = int(max_requests)
        self._clients: Dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def _cleanup_client_unlocked(self, client_id: str, now: float) -> None:
        """Purges timestamps older than rolling window for a specific client."""
        cutoff = now - self.window_seconds
        client_deque = self._clients[client_id]
        while client_deque and client_deque[0] < cutoff:
            client_deque.popleft()
        if not client_deque:
            del self._clients[client_id]

    def allow(self, client_id: str = "default") -> bool:
        """
        Checks if client has exceeded `max_requests` within `window_seconds`.
        Appends current timestamp and returns True if allowed, False otherwise.
        """
        now = time.time()
        with self._lock:
            self._cleanup_client_unlocked(client_id, now)
            client_deque = self._clients[client_id]
            if len(client_deque) < self.max_requests:
                client_deque.append(now)
                return True
            return False

    def current_requests(self, client_id: str = "default") -> int:
        """Returns the number of active requests in the current window for client."""
        now = time.time()
        with self._lock:
            if client_id in self._clients:
                self._cleanup_client_unlocked(client_id, now)
                return len(self._clients.get(client_id, deque()))
            return 0

    def cleanup(self) -> None:
        """Global cleanup purging expired timestamps across all clients."""
        now = time.time()
        with self._lock:
            active_clients = list(self._clients.keys())
            for cid in active_clients:
                self._cleanup_client_unlocked(cid, now)

    def reset(self, client_id: Optional[str] = None) -> None:
        """Resets request history for a specific client or all clients."""
        with self._lock:
            if client_id:
                if client_id in self._clients:
                    del self._clients[client_id]
            else:
                self._clients.clear()
