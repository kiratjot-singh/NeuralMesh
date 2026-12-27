import sys
import time
import unittest
from pathlib import Path

# Add project root and inference-service to sys.path
project_root = Path(__file__).resolve().parent.parent
sys.path.append(str(project_root))
sys.path.append(str(project_root / "inference-service"))

from rate_limiter.token_bucket import TokenBucket
from rate_limiter.sliding_window import SlidingWindowLimiter
from rate_limiter.adaptive_controller import AdaptiveController
from rate_limiter.metrics import SystemMetrics
from rate_limiter.limiter import AdaptiveRateLimiter

class TestRateLimiter(unittest.TestCase):

    # =====================================================================
    # 1. TokenBucket Tests
    # =====================================================================

    def test_token_bucket_burst_and_exhaustion(self):
        bucket = TokenBucket(capacity=5.0, refill_rate=1.0)
        self.assertEqual(bucket.available_tokens(), 5.0)

        for _ in range(5):
            self.assertTrue(bucket.allow(1.0))

        # 6th request should be rejected
        self.assertFalse(bucket.allow(1.0))
        self.assertEqual(bucket.available_tokens(), 0.0)

    def test_token_bucket_refill(self):
        bucket = TokenBucket(capacity=5.0, refill_rate=10.0)
        for _ in range(5):
            bucket.allow(1.0)
        self.assertFalse(bucket.allow(1.0))

        time.sleep(0.25)
        self.assertGreaterEqual(bucket.available_tokens(), 2.0)
        self.assertTrue(bucket.allow(1.0))

    def test_token_bucket_reset(self):
        bucket = TokenBucket(capacity=5.0, refill_rate=1.0)
        for _ in range(5):
            bucket.allow(1.0)
        self.assertFalse(bucket.allow(1.0))

        bucket.reset()
        self.assertEqual(bucket.available_tokens(), 5.0)
        self.assertTrue(bucket.allow(1.0))

    # =====================================================================
    # 2. SlidingWindowLimiter Tests
    # =====================================================================

    def test_sliding_window_threshold_and_rejection(self):
        limiter = SlidingWindowLimiter(window_seconds=10.0, max_requests=3)
        client = "client_test_1"

        self.assertTrue(limiter.allow(client))
        self.assertTrue(limiter.allow(client))
        self.assertTrue(limiter.allow(client))
        self.assertEqual(limiter.current_requests(client), 3)

        self.assertFalse(limiter.allow(client))

    def test_sliding_window_expiration(self):
        limiter = SlidingWindowLimiter(window_seconds=0.2, max_requests=2)
        client = "client_test_exp"

        self.assertTrue(limiter.allow(client))
        self.assertTrue(limiter.allow(client))
        self.assertFalse(limiter.allow(client))

        time.sleep(0.25)
        self.assertTrue(limiter.allow(client))

    def test_sliding_window_reset(self):
        limiter = SlidingWindowLimiter(window_seconds=10.0, max_requests=2)
        client = "client_test_reset"

        limiter.allow(client)
        limiter.allow(client)
        self.assertFalse(limiter.allow(client))

        limiter.reset(client)
        self.assertTrue(limiter.allow(client))

    # =====================================================================
    # 3. AdaptiveController Tests
    # =====================================================================

    def test_adaptive_controller_rules(self):
        controller = AdaptiveController(base_allowed_rps=30)

        # 1. Normal system load -> base allowed RPS (30)
        m_normal = {"cpuUsage": 25.0, "memoryUsage": 40.0, "queueLength": 2, "averageLatency": 150.0}
        self.assertEqual(controller.get_allowed_rps(m_normal), 30)

        # 2. CPU > 90% -> 5 RPS
        m_cpu_high = {"cpuUsage": 95.0, "memoryUsage": 40.0, "queueLength": 0, "averageLatency": 100.0}
        self.assertEqual(controller.get_allowed_rps(m_cpu_high), 5)

        # 3. CPU > 80% -> 10 RPS
        m_cpu_mid = {"cpuUsage": 84.0, "memoryUsage": 40.0, "queueLength": 0, "averageLatency": 100.0}
        self.assertEqual(controller.get_allowed_rps(m_cpu_mid), 10)

        # 4. Memory > 85% -> 8 RPS
        m_mem_high = {"cpuUsage": 50.0, "memoryUsage": 88.0, "queueLength": 0, "averageLatency": 100.0}
        self.assertEqual(controller.get_allowed_rps(m_mem_high), 8)

        # 5. Queue > 20 -> 8 RPS
        m_queue_high = {"cpuUsage": 50.0, "memoryUsage": 40.0, "queueLength": 25, "averageLatency": 100.0}
        self.assertEqual(controller.get_allowed_rps(m_queue_high), 8)

        # 6. Latency > 2000ms -> 12 RPS
        m_lat_high = {"cpuUsage": 50.0, "memoryUsage": 40.0, "queueLength": 2, "averageLatency": 2500.0}
        self.assertEqual(controller.get_allowed_rps(m_lat_high), 12)

    # =====================================================================
    # 4. End-to-End AdaptiveRateLimiter Tests
    # =====================================================================

    def test_limiter_e2e_allowed(self):
        limiter = AdaptiveRateLimiter(bucket_capacity=10.0, bucket_refill_rate=5.0, window_max_requests=10)
        res = limiter.allow("user1")
        self.assertTrue(res["allowed"])
        self.assertEqual(res["reason"], "Allowed")
        self.assertIn("bucketTokens", res)
        self.assertIn("allowedRPS", res)

    def test_limiter_e2e_bucket_exhausted(self):
        limiter = AdaptiveRateLimiter(bucket_capacity=2.0, bucket_refill_rate=0.1, window_max_requests=10)
        self.assertTrue(limiter.allow("user1")["allowed"])
        self.assertTrue(limiter.allow("user1")["allowed"])

        res = limiter.allow("user1")
        self.assertFalse(res["allowed"])
        self.assertEqual(res["reason"], "Token Bucket Exhausted")

    def test_limiter_e2e_sliding_window_exceeded(self):
        limiter = AdaptiveRateLimiter(bucket_capacity=20.0, window_max_requests=2)
        self.assertTrue(limiter.allow("user1")["allowed"])
        self.assertTrue(limiter.allow("user1")["allowed"])

        res = limiter.allow("user1")
        self.assertFalse(res["allowed"])
        self.assertEqual(res["reason"], "Sliding Window Limit")

    def test_limiter_e2e_adaptive_controller_limited(self):
        limiter = AdaptiveRateLimiter(bucket_capacity=50.0, window_max_requests=50, base_allowed_rps=30)
        
        # Force queueLength to 25 -> AdaptiveController sets allowed_rps = 8
        for _ in range(25):
            limiter.metrics.increment_queue()

        # Record 10 requests -> currentRPS = 10 (10 >= 8)
        for _ in range(10):
            limiter.metrics.record_request()

        res = limiter.allow("user1")
        self.assertFalse(res["allowed"])
        self.assertEqual(res["reason"], "Adaptive Controller Limited")

    # =====================================================================
    # 5. FastAPI Integration Tests
    # =====================================================================

    def test_fastapi_rate_limiter_stats_endpoint(self):
        from fastapi.testclient import TestClient
        from app import app
        client = TestClient(app)
        res = client.get("/rate-limiter/stats")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("currentRPS", data)
        self.assertIn("allowedRPS", data)
        self.assertIn("queueLength", data)
        self.assertIn("activeRequests", data)
        self.assertIn("cpuUsage", data)
        self.assertIn("memoryUsage", data)
        self.assertIn("bucketTokens", data)
        self.assertIn("cacheHitRate", data)
        self.assertIn("averageLatency", data)

if __name__ == "__main__":
    unittest.main()
