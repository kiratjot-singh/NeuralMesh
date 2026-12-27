export interface RouterPrediction {
  tier: "FAST" | "BALANCED" | "PREMIUM";
  confidence: number;
  probabilities: Record<string, number>;
  topFeatures: string[];
  groupedImportance?: {
    promptLength: number;
    containsCode: number;
    systemDesign: number;
    embedding: number;
  };
  latencySavedPercent?: number;
  memorySavedPercent?: number;
}

export interface InferenceRequest {
  id: string;
  timestamp: string;
  prompt: string;
  response: string;
  tier: "FAST" | "BALANCED" | "PREMIUM";
  model: string;
  latencyMs: number;
  queueTimeMs: number;
  modelLoadTimeMs: number;
  generationTimeMs: number;
  embeddingTimeMs: number;
  vectorSearchTimeMs: number;
  sqliteLookupTimeMs: number;
  routerDecisionTimeMs: number;
  inputTokens: number;
  outputTokens: number;
  memoryBeforeMb: number;
  memoryAfterMb: number;
  memoryDeltaMb: number;
  cacheHit: boolean;
  cacheLevel: "L1" | "L2" | null;
  similarity: number | null;
  status: "success" | "error";
  routerDecision: string;
  serializationTimeMs: number;
  routerPrediction?: RouterPrediction;
}

export interface ModelStats {
  id: string;
  name: string;
  tier: string;
  status: "loaded" | "unloaded";
  memoryUsageGb: number;
  requestsServed: number;
  avgLatencyMs: number;
  tokensPerSec: number;
  queueLength: number;
  avgResponseLength: number;
}

export interface L1CacheStats {
  size: number;
  maxSize: number;
  hits: number;
  misses: number;
  hitRate: number;
  missRate: number;
  evictions: number;
  avgLookupTimeMs: number;
  memoryConsumptionKb: number;
}

export interface L2CacheStats {
  vectorsStored: number;
  sqliteRecords: number;
  similarityThreshold: number;
  avgSimilarity: number;
  embeddingTimeMs: number;
  vectorSearchTimeMs: number;
  sqliteLookupTimeMs: number;
  promotionRate: number;
}

export interface RouterStats {
  currentRouter: string;
  avgDecisionTimeMs: number;
  accuracy: number;
  distribution: {
    fast: number;
    balanced: number;
    premium: number;
  };
  featureImportance: {
    promptLength: number;
    code: number;
    math: number;
    systemDesign: number;
    generalQA: number;
  };
  confusionMatrix: {
    actual: string;
    predicted: string;
    value: number;
  }[];
}

export interface BenchmarkResult {
  model: string;
  avgLatencyMs: number;
  p50: number;
  p95: number;
  p99: number;
  avgMemoryGb: number;
  peakMemoryGb: number;
  avgTokensPerSec: number;
  avgSimilarity: number;
  radarStats: {
    subject: string;
    A: number;
    fullMark: number;
  }[];
}

export interface SystemServiceMetrics {
  name: string;
  cpu: number;
  ram: number;
  status: "healthy" | "degraded" | "failed";
  uptime: string;
}

export interface LogMessage {
  id: string;
  timestamp: string;
  level: "INFO" | "WARN" | "ERROR" | "DEBUG";
  category: "CACHE" | "ROUTER" | "MODEL" | "SEARCH" | "SYSTEM" | "GATEWAY";
  message: string;
}
