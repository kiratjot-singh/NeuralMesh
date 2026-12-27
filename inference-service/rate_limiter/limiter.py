from typing import Dict, Any
from rate_limiter.metrics import SystemMetrics
from rate_limiter.token_bucket import TokenBucket
from rate_limiter.sliding_window import SlidingWindowLimiter
from rate_limiter.adaptive_controller import AdaptiveController

class AdaptiveRateLimiter:
    """
    Main Rate Limiter orchestrator. Executes 3-stage validation pipeline:
    Token Bucket -> Sliding Window -> Adaptive Controller -> Decision
    """
    def __init__(
        self,
        bucket_capacity: float = 20.0,
        bucket_refill_rate: float = 10.0,
        window_seconds: float = 60.0,
        window_max_requests: int = 30,
        base_allowed_rps: int = 30
    ):
        self.metrics = SystemMetrics(window_seconds=window_seconds)
        self.bucket = TokenBucket(capacity=bucket_capacity, refill_rate=bucket_refill_rate)
        self.sliding_window = SlidingWindowLimiter(window_seconds=window_seconds, max_requests=window_max_requests)
        self.controller = AdaptiveController(base_allowed_rps=base_allowed_rps)

    def allow(self, client_id: str = "default") -> Dict[str, Any]:
        """
        Executes rate limit pipeline for incoming request.
        """
        m = self.metrics.get_metrics()
        allowed_rps = self.controller.get_allowed_rps(m)
        bucket_tokens = self.bucket.available_tokens()

        # 1. Token Bucket Check
        if not self.bucket.allow(1.0):
            return {
                "allowed": False,
                "reason": "Token Bucket Exhausted",
                "bucketTokens": self.bucket.available_tokens(),
                "currentRPS": m["currentRPS"],
                "allowedRPS": allowed_rps,
                "queueLength": m["queueLength"],
                "cpu": m["cpuUsage"],
                "memory": m["memoryUsage"]
            }

        # 2. Sliding Window Check
        if not self.sliding_window.allow(client_id):
            return {
                "allowed": False,
                "reason": "Sliding Window Limit",
                "bucketTokens": self.bucket.available_tokens(),
                "currentRPS": m["currentRPS"],
                "allowedRPS": allowed_rps,
                "queueLength": m["queueLength"],
                "cpu": m["cpuUsage"],
                "memory": m["memoryUsage"]
            }

        # 3. Adaptive Controller Check
        if m["currentRPS"] >= allowed_rps:
            return {
                "allowed": False,
                "reason": "Adaptive Controller Limited",
                "bucketTokens": self.bucket.available_tokens(),
                "currentRPS": m["currentRPS"],
                "allowedRPS": allowed_rps,
                "queueLength": m["queueLength"],
                "cpu": m["cpuUsage"],
                "memory": m["memoryUsage"]
            }

        # 4. Request Allowed
        self.metrics.record_request()
        return {
            "allowed": True,
            "reason": "Allowed",
            "bucketTokens": self.bucket.available_tokens(),
            "currentRPS": m["currentRPS"],
            "allowedRPS": allowed_rps,
            "queueLength": m["queueLength"],
            "cpu": m["cpuUsage"],
            "memory": m["memoryUsage"]
        }

    def get_stats(self) -> Dict[str, Any]:
        """
        Returns snapshot metrics required for GET /rate-limiter/stats dashboard endpoint.
        """
        m = self.metrics.get_metrics()
        allowed_rps = self.controller.get_allowed_rps(m)
        return {
            "currentRPS": m["currentRPS"],
            "allowedRPS": allowed_rps,
            "queueLength": m["queueLength"],
            "activeRequests": m["activeRequests"],
            "cpuUsage": m["cpuUsage"],
            "memoryUsage": m["memoryUsage"],
            "bucketTokens": self.bucket.available_tokens(),
            "cacheHitRate": m["cacheHitRate"],
            "averageLatency": m["averageLatency"]
        }
