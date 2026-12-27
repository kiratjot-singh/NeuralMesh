import time
import threading

class TokenBucket:
    """
    Thread-safe Token Bucket implementation for rate limiting.
    Provides continuous token refill based on elapsed time with O(1) time complexity.
    """
    def __init__(self, capacity: float = 20.0, refill_rate: float = 10.0):
        """
        :param capacity: Maximum number of tokens the bucket can hold.
        :param refill_rate: Tokens added per second.
        """
        self.capacity = float(capacity)
        self.refill_rate = float(refill_rate)
        self.tokens = float(capacity)
        self.last_refill_time = time.time()
        self._lock = threading.Lock()

    def _refill_unlocked(self, now: float) -> None:
        """Internal helper to calculate elapsed time and add tokens."""
        elapsed = now - self.last_refill_time
        if elapsed > 0:
            added_tokens = elapsed * self.refill_rate
            self.tokens = min(self.capacity, self.tokens + added_tokens)
            self.last_refill_time = now

    def refill(self) -> None:
        """Refills the token bucket up to capacity based on elapsed time."""
        now = time.time()
        with self._lock:
            self._refill_unlocked(now)

    def allow(self, cost: float = 1.0) -> bool:
        """
        Attempts to consume `cost` tokens.
        Returns True if tokens were available and consumed, False otherwise.
        """
        now = time.time()
        with self._lock:
            self._refill_unlocked(now)
            if self.tokens >= cost:
                self.tokens -= cost
                return True
            return False

    def available_tokens(self) -> float:
        """Returns the current number of available tokens after refill."""
        now = time.time()
        with self._lock:
            self._refill_unlocked(now)
            return round(self.tokens, 2)

    def reset(self) -> None:
        """Resets the bucket to full capacity."""
        now = time.time()
        with self._lock:
            self.tokens = self.capacity
            self.last_refill_time = now
