from typing import Dict, Any, Union
from rate_limiter.metrics import SystemMetrics

class AdaptiveController:
    """
    Evaluates real-time system metrics (CPU, Memory, Queue, Latency, Cache Hit Rate)
    and dynamically outputs the maximum allowed Requests Per Second (allowed_rps).
    Modularly designed to allow future substitution with an ML model.
    """
    def __init__(self, base_allowed_rps: int = 30):
        self.base_allowed_rps = base_allowed_rps

    def get_allowed_rps(self, metrics: Union[Dict[str, Any], SystemMetrics]) -> int:
        """
        Calculates dynamic allowed RPS based on system load metrics.
        :param metrics: Dictionary of telemetry metrics or SystemMetrics object.
        """
        if isinstance(metrics, SystemMetrics):
            m = metrics.get_metrics()
        else:
            m = metrics

        cpu = m.get("cpuUsage", 0.0)
        memory = m.get("memoryUsage", 0.0)
        queue = m.get("queueLength", 0)
        latency = m.get("averageLatency", 0.0)

        # Rule-based threshold evaluation
        if cpu > 90.0:
            return 5
        elif cpu > 80.0:
            return 10
        elif memory > 85.0:
            return 8
        elif queue > 20:
            return 8
        elif latency > 2000.0:
            return 12
        else:
            return self.base_allowed_rps
