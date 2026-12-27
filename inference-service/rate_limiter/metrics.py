import time
import threading
import psutil
from collections import deque
from typing import Dict, Any

class SystemMetrics:
    """
    Maintains real-time thread-safe metrics required by the adaptive controller.
    Tracks CPU, Memory, Queue length, Active Requests, Moving Avg Latency, RPS,
    and Cache Hit Rates without blocking inference execution.
    """
    def __init__(self, window_seconds: float = 60.0):
        self._lock = threading.Lock()
        self.window_seconds = window_seconds

        self._active_requests = 0
        self._queue_length = 0
        self._cache_hits = 0
        self._cache_misses = 0

        # Deque for request timestamps (to compute current RPS)
        self._request_timestamps = deque()
        
        # Deque for recent request latencies in ms (to compute average latency)
        self._latency_history = deque(maxlen=100)

    def record_request(self) -> None:
        """Called when a new request is admitted."""
        now = time.time()
        with self._lock:
            self._active_requests += 1
            self._request_timestamps.append(now)
            self._cleanup_timestamps(now)

    def finish_request(self, latency_ms: float) -> None:
        """Called when a request finishes to record latency and decrement active counter."""
        with self._lock:
            if self._active_requests > 0:
                self._active_requests -= 1
            self._latency_history.append(float(latency_ms))

    def record_cache_hit(self) -> None:
        """Record an L1 or L2 cache hit."""
        with self._lock:
            self._cache_hits += 1

    def record_cache_miss(self) -> None:
        """Record a cache miss."""
        with self._lock:
            self._cache_misses += 1

    def increment_queue(self) -> None:
        """Increment current queue length."""
        with self._lock:
            self._queue_length += 1

    def decrement_queue(self) -> None:
        """Decrement current queue length."""
        with self._lock:
            if self._queue_length > 0:
                self._queue_length -= 1

    def _cleanup_timestamps(self, now: float) -> None:
        """Helper to remove timestamps older than rolling window."""
        cutoff = now - 1.0  # Calculate RPS over rolling 1 second window
        while self._request_timestamps and self._request_timestamps[0] < cutoff:
            self._request_timestamps.popleft()

    def get_metrics(self) -> Dict[str, Any]:
        """
        Snapshot current system metrics. Thread-safe and non-blocking.
        """
        now = time.time()
        
        # psutil calls (non-blocking when interval=None)
        cpu_usage = psutil.cpu_percent(interval=None)
        memory_usage = psutil.virtual_memory().percent

        with self._lock:
            self._cleanup_timestamps(now)
            current_rps = len(self._request_timestamps)
            
            avg_latency = (
                sum(self._latency_history) / len(self._latency_history)
                if self._latency_history
                else 0.0
            )

            total_cache_events = self._cache_hits + self._cache_misses
            cache_hit_rate = (
                self._cache_hits / total_cache_events
                if total_cache_events > 0
                else 0.0
            )

            return {
                "cpuUsage": round(float(cpu_usage), 1),
                "memoryUsage": round(float(memory_usage), 1),
                "queueLength": int(self._queue_length),
                "activeRequests": int(self._active_requests),
                "averageLatency": round(float(avg_latency), 2),
                "currentRPS": int(current_rps),
                "cacheHits": int(self._cache_hits),
                "cacheMisses": int(self._cache_misses),
                "cacheHitRate": round(float(cache_hit_rate), 4),
            }
