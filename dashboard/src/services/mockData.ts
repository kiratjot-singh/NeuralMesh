// Static configuration only: no invented metrics. Keep model IDs in sync with registry.py.
import type { InferenceRequest, ModelStats, BenchmarkResult, SystemServiceMetrics, LogMessage } from "../types";

const model = (id: string, name: string, tier: ModelStats["tier"]): ModelStats => ({
  id, name, tier,
  status: "loaded",
  memoryUsageGb: 0,
  requestsServed: 0,
  avgLatencyMs: 0,
  tokensPerSec: 0,
  queueLength: 0,
  avgResponseLength: 0
});

export const MODELS_LIST: ModelStats[] = [
  model("fast", "nvidia/nemotron-3.5-lightning-30b-a3b", "FAST"),
  model("balanced", "poolside/laguna-xs-2.1", "BALANCED"),
  model("premium", "nvidia/nemotron-3.5-super-vl-120b-a12b", "PREMIUM")
];

export const BENCHMARK_DATA: BenchmarkResult[] = [];
export const generateHistoricalRequests = (): InferenceRequest[] => [];
export const generateMockLogs = (): LogMessage[] => [];
export const getSystemStatus = (): SystemServiceMetrics[] => [];
