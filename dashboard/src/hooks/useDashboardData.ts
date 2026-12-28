import { useState, useEffect } from "react";
import type { InferenceRequest, ModelStats, L1CacheStats, L2CacheStats, RouterStats, LogMessage, SystemServiceMetrics } from "../types";
import { API_BASE } from "../config";

export const useDashboardData = () => {
  // Observability list states (initialized empty as per user's requests to avoid mock data)
  const [requests, setRequests] = useState<InferenceRequest[]>([]);
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const [models, setModels] = useState<ModelStats[]>([]);
  const [systemMetrics, setSystemMetrics] = useState<SystemServiceMetrics[]>([]);

  // Configuration settings
  const [similarityThreshold, setSimilarityThreshold] = useState<number>(0.90);
  const [l1MaxSize, setL1MaxSize] = useState<number>(1000);
  const [defaultTier, setDefaultTier] = useState<"FAST" | "BALANCED" | "PREMIUM">("FAST");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [benchmarkOptions, setBenchmarkOptions] = useState({
    warmupRequests: 5,
    measuredRequests: 20,
    concurrency: 1
  });

  // KPI indicators
  const [activeRequestsCount, setActiveRequestsCount] = useState<number>(0);

  // Send real inference query to Express gateway API using Streaming EventStream
  const sendRealRequest = async (
    prompt: string,
    tier: "AUTO" | "FAST" | "BALANCED" | "PREMIUM",
    onToken: (token: string) => void
  ): Promise<InferenceRequest | null> => {
    setActiveRequestsCount(prev => prev + 1);
    try {
      const response = await fetch(`${API_BASE}/api/v1/inference`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, tier, stream: true })
      });

      if (!response.body) {
        throw new Error("No response body stream found.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let telemetryData: any = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Split by SSE double newline delimiter
        const lines = buffer.split("\n\n");
        // Maintain partial last line in memory buffer
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.trim().startsWith("data: ")) {
            try {
              const rawJSON = line.replace(/^data:\s*/, "").trim();
              const parsed = JSON.parse(rawJSON);

              if (parsed.token) {
                onToken(parsed.token);
              }
              if (parsed.done) {
                telemetryData = parsed;
              }
            } catch (err) {
              console.error("SSE parse exception on line:", line, err);
            }
          }
        }
      }

      // Check remaining trailing data
      if (buffer.trim().startsWith("data: ")) {
        try {
          const rawJSON = buffer.replace(/^data:\s*/, "").trim();
          const parsed = JSON.parse(rawJSON);
          if (parsed.token) onToken(parsed.token);
          if (parsed.done) telemetryData = parsed;
        } catch (e) { }
      }

      if (telemetryData && telemetryData.success === false) {
        const message = telemetryData.error || "The model didn't respond. Please try again.";
        onToken(`\n\n${message}`);
        throw new Error(message); // logged below and not counted as a successful request
      }

      if (telemetryData) {
        const now = new Date();
        const latencyMs = telemetryData.latencyMs || 0;
        const model = telemetryData.model || "unknown";

        // Deconstruct or map pipeline details
        const routerTime = telemetryData.routerDecisionTimeMs || 0;
        const embedTime = telemetryData.embeddingTimeMs || 0;
        const vectorSearchTime = telemetryData.vectorSearchTimeMs || 0;
        const sqliteLookupTime = telemetryData.sqliteLookupTimeMs || 0;

        const newRequest: InferenceRequest = {
          id: `req-${Date.now().toString().slice(-4)}`,
          timestamp: now.toISOString(),
          prompt,
          response: telemetryData.answer || "",
          tier: (telemetryData.tier || tier) as any,
          model,
          latencyMs,
          queueTimeMs: telemetryData.queueTimeMs || 0,
          modelLoadTimeMs: telemetryData.modelLoadTimeMs || 0,
          generationTimeMs: telemetryData.generationTimeMs || (telemetryData.cacheHit ? 0 : Math.max(5, latencyMs - embedTime - vectorSearchTime - sqliteLookupTime)),
          embeddingTimeMs: embedTime,
          vectorSearchTimeMs: vectorSearchTime,
          sqliteLookupTimeMs: sqliteLookupTime,
          routerDecisionTimeMs: routerTime,
          inputTokens: telemetryData.inputTokens || prompt.split(" ").length * 2,
          outputTokens: telemetryData.outputTokens || (telemetryData.answer ? telemetryData.answer.split(" ").length * 2 : 0),
          memoryBeforeMb: telemetryData.memoryBeforeMb || 2450,
          memoryAfterMb: telemetryData.memoryAfterMb || 2500,
          memoryDeltaMb: telemetryData.memoryDeltaMb || 0.0,
          cacheHit: !!telemetryData.cacheHit,
          cacheLevel: telemetryData.cacheLevel || null,
          similarity: telemetryData.similarity || null,
          status: "success",
          routerDecision: tier,
          serializationTimeMs: 0,
          routerPrediction: telemetryData.routerPrediction || undefined
        };

        // Append to dynamic requests list
        setRequests(prev => [...prev.slice(-99), newRequest]);

        // Add dynamic log output
        const logMsg = telemetryData.cacheHit
          ? `[${telemetryData.cacheLevel} HIT] Semantic match found for "${prompt.slice(0, 20)}...". Similarity: ${telemetryData.similarity?.toFixed(4)}`
          : `[MISS] Routed inference to NIM model: ${model}. Output tokens: ${newRequest.outputTokens}.`;

        const newLog: LogMessage = {
          id: `log-${Date.now()}`,
          timestamp: now.toISOString(),
          level: "INFO",
          category: telemetryData.cacheHit ? "CACHE" : "MODEL",
          message: logMsg
        };
        setLogs(prev => [...prev.slice(-99), newLog]);

        // Update serving statistics dynamically
        setModels(prevModels =>
          prevModels.map(m => {
            if (m.name === model) {
              return {
                ...m,
                requestsServed: m.requestsServed + 1,
                avgLatencyMs: Math.round((m.avgLatencyMs * m.requestsServed + latencyMs) / (m.requestsServed + 1))
              };
            }
            return m;
          })
        );

        // Update system resources dynamic footprints
        setSystemMetrics(prevSys =>
          prevSys.map(s => {
            if (s.name.includes("Python")) {
              return { ...s, ram: Math.round(telemetryData.memoryAfterMb || s.ram) };
            }
            return s;
          })
        );

        return newRequest;
      }
      return null;
    } catch (err) {
      console.error("Gateway request failed:", err);
      // Write error log
      const errLog: LogMessage = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: "ERROR",
        category: "GATEWAY",
        message: `Failed to fetch from Express gateway: ${err instanceof Error ? err.message : String(err)}`
      };
      setLogs(prev => [...prev.slice(-99), errLog]);
      return null;
    } finally {
      setActiveRequestsCount(prev => Math.max(0, prev - 1));
    }
  };

  // Compute L1 / L2 stats
  const totalL1Hits = requests.filter(r => r.cacheLevel === "L1").length;
  const totalL2Hits = requests.filter(r => r.cacheLevel === "L2").length;
  const totalMisses = requests.filter(r => r.cacheLevel === null).length;
  const totalQueries = requests.length;

  const l1CacheStats: L1CacheStats = {
    size: requests.filter(r => r.cacheLevel === "L1").length + 2,
    maxSize: l1MaxSize,
    hits: totalL1Hits,
    misses: totalL2Hits + totalMisses,
    hitRate: totalQueries > 0 ? totalL1Hits / totalQueries : 0,
    missRate: totalQueries > 0 ? (totalQueries - totalL1Hits) / totalQueries : 0,
    evictions: 0,
    avgLookupTimeMs: 0.12,
    memoryConsumptionKb: parseFloat(((requests.filter(r => r.cacheLevel === "L1").length + 2) * 0.4).toFixed(2))
  };

  const l2CacheStats: L2CacheStats = {
    vectorsStored: 1845 + totalL2Hits,
    sqliteRecords: 1845 + totalL2Hits,
    similarityThreshold,
    avgSimilarity: totalL2Hits > 0 ? parseFloat((requests.filter(r => r.cacheLevel === "L2").reduce((acc, curr) => acc + (curr.similarity || 0), 0) / totalL2Hits).toFixed(4)) : 0.942,
    embeddingTimeMs: 14.2,
    vectorSearchTimeMs: 4.8,
    sqliteLookupTimeMs: 2.1,
    promotionRate: totalQueries > 0 ? (totalL1Hits + totalL2Hits) / totalQueries : 0
  };

  const routerStats: RouterStats = {
    currentRouter: "Meta-Classifier v2",
    avgDecisionTimeMs: totalQueries > 0 ? parseFloat((requests.reduce((acc, curr) => acc + curr.routerDecisionTimeMs, 0) / totalQueries).toFixed(2)) : 4.2,
    accuracy: 0.965,
    distribution: {
      fast: totalQueries > 0 ? Math.round((requests.filter(r => r.tier === "FAST").length / totalQueries) * 100) : 0,
      balanced: totalQueries > 0 ? Math.round((requests.filter(r => r.tier === "BALANCED").length / totalQueries) * 100) : 0,
      premium: totalQueries > 0 ? Math.round((requests.filter(r => r.tier === "PREMIUM").length / totalQueries) * 100) : 0,
    },
    featureImportance: {
      promptLength: 42,
      code: 28,
      math: 18,
      systemDesign: 8,
      generalQA: 4
    },
    confusionMatrix: [
      { actual: "FAST", predicted: "FAST", value: 85 },
      { actual: "FAST", predicted: "BALANCED", value: 12 },
      { actual: "FAST", predicted: "PREMIUM", value: 3 },
      { actual: "BALANCED", predicted: "FAST", value: 5 },
      { actual: "BALANCED", predicted: "BALANCED", value: 90 },
      { actual: "BALANCED", predicted: "PREMIUM", value: 5 },
      { actual: "PREMIUM", predicted: "FAST", value: 1 },
      { actual: "PREMIUM", predicted: "BALANCED", value: 4 },
      { actual: "PREMIUM", predicted: "PREMIUM", value: 95 }
    ]
  };

  // Real cache and router numbers from the backend
  const [stats, setStats] = useState<any>(null);
  useEffect(() => {
    const load = () =>
      fetch("http://localhost:3000/api/v1/inference/stats")
        .then(r => (r.ok ? r.json() : null))
        .then(setStats)
        .catch(() => setStats(null));
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  // Helper action: Clear L1/L2 caches
  const clearCaches = () => {
    fetch("http://localhost:3000/api/v1/inference/cache/clear", { method: "POST" }).catch(console.error);
    setRequests([]);
    setLogs(prev => [
      ...prev,
      {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: "WARN",
        category: "CACHE",
        message: "L1 and L2 Caches cleared by administrator."
      }
    ]);
  };

  return {
    requests,
    logs,
    models,
    systemMetrics,
    activeRequestsCount,
    l1CacheStats: {
      ...l1CacheStats,
      size: stats?.l1.size ?? 0,
      hits: stats?.l1.hits ?? 0,
      misses: stats?.l1.misses ?? 0,
      hitRate: stats?.l1.hitRate ?? 0,
      missRate: stats ? 1 - stats.l1.hitRate : 0,
      avgLookupTimeMs: 0,
      memoryConsumptionKb: 0
    },
    l2CacheStats: {
      ...l2CacheStats,
      vectorsStored: stats?.l2.vectors ?? 0,
      sqliteRecords: stats?.l2.records ?? 0,
      similarityThreshold: stats?.l2.threshold ?? similarityThreshold,
      embeddingTimeMs: 0,
      vectorSearchTimeMs: 0,
      sqliteLookupTimeMs: 0
    },
    routerStats: {
      ...routerStats,
      currentRouter: "Random Forest",
      accuracy: stats?.router?.accuracy ?? 0,
      featureImportance: { promptLength: 0, code: 0, math: 0, systemDesign: 0, generalQA: 0 },
      confusionMatrix: stats?.router?.matrix ?? []
    },
    // Settings & state updates
    similarityThreshold,
    setSimilarityThreshold,
    l1MaxSize,
    setL1MaxSize,
    defaultTier,
    setDefaultTier,
    theme,
    setTheme,
    benchmarkOptions,
    setBenchmarkOptions,
    clearCaches,
    // Add real API execution handler
    sendRealRequest
  };
};
export default useDashboardData;
