import React, { useMemo } from "react";
import type { L1CacheStats, L2CacheStats } from "../types";
import { Layers, Database, TrendingUp } from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from "recharts";

interface CacheAnalyticsProps {
  l1Stats: L1CacheStats;
  l2Stats: L2CacheStats;
  onClearCaches: () => void;
}

export const CacheAnalytics: React.FC<CacheAnalyticsProps> = ({
  l1Stats,
  l2Stats,
  onClearCaches
}) => {
  // Mock cache growth data
  const cacheGrowthData: any[] = useMemo(() => [], []); // no history recorded yet

  // Similarity distribution data (L2 cache cosine similarities)
  const similarityDist: any[] = []; // no history recorded yet

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider flex items-center space-x-2">
            <Layers className="w-5 h-5 text-purple-400" />
            <span>CACHE ANALYTICS</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">Observability and metrics comparison for L1 and L2 optimization caches.</p>
        </div>
        <button
          onClick={onClearCaches}
          className="px-3 py-1.5 bg-rose-600/10 border border-rose-500/30 hover:bg-rose-600 hover:text-white text-rose-400 rounded text-xs font-semibold transition-all duration-200"
        >
          Flush Caches
        </button>
      </div>

      {/* Two Columns for L1 and L2 Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* L1 Cache Card */}
        <div className="bg-[#121520] border border-[#1E2335] rounded-lg p-5">
          <div className="flex items-center space-x-2 mb-4">
            <TrendingUp className="w-5 h-5 text-purple-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">L1 Cache (In-Memory Exact Match)</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Current Size</span>
              <span className="text-lg font-bold text-gray-100">{l1Stats.size}</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Hit Rate</span>
              <span className="text-lg font-bold text-emerald-400">{(l1Stats.hitRate * 100).toFixed(1)}%</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Lookup Latency</span>
              <span className="text-lg font-bold text-blue-400">{l1Stats.avgLookupTimeMs} ms</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Max Size</span>
              <span className="text-lg font-bold text-gray-400">{l1Stats.maxSize}</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Evictions</span>
              <span className="text-lg font-bold text-rose-400">{l1Stats.evictions}</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">RAM Usage</span>
              <span className="text-lg font-bold text-gray-300">{l1Stats.memoryConsumptionKb} KB</span>
            </div>
          </div>
        </div>

        {/* L2 Cache Card */}
        <div className="bg-[#121520] border border-[#1E2335] rounded-lg p-5">
          <div className="flex items-center space-x-2 mb-4">
            <Database className="w-5 h-5 text-indigo-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">L2 Cache (FAISS Vector Store + SQLite)</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Vectors Stored</span>
              <span className="text-lg font-bold text-gray-100">{l2Stats.vectorsStored}</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">SQLite Records</span>
              <span className="text-lg font-bold text-gray-300">{l2Stats.sqliteRecords}</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Threshold</span>
              <span className="text-lg font-bold text-purple-400">{l2Stats.similarityThreshold.toFixed(2)}</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Vector Search Latency</span>
              <span className="text-lg font-bold text-blue-400">{l2Stats.vectorSearchTimeMs} ms</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">Embedding Latency</span>
              <span className="text-lg font-bold text-blue-400">{l2Stats.embeddingTimeMs} ms</span>
            </div>
            <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
              <span className="text-[10px] text-gray-500 block uppercase font-bold tracking-wider">L1 Promotion Rate</span>
              <span className="text-lg font-bold text-emerald-400">{(l2Stats.promotionRate * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Chart Rows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cache size growth chart */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-300 mb-4">Cache Size Growth Over Time</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cacheGrowthData}>
                <defs>
                  <linearGradient id="colorL2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2335" />
                <XAxis dataKey="hour" stroke="#6B7280" style={{ fontSize: 9 }} />
                <YAxis stroke="#6B7280" style={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0B0D17", borderColor: "#1E2335", color: "#F3F4F6", fontSize: 11 }} />
                <Area type="monotone" dataKey="L2Size" stroke="#4f46e5" fillOpacity={1} fill="url(#colorL2)" name="L2 Size (Vectors)" />
                <Area type="monotone" dataKey="L1Size" stroke="#a855f7" fill="none" name="L1 Size (Entries)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cosine similarity distribution */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-300 mb-4">Cosine Similarity Distribution (L2 Hits)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={similarityDist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2335" />
                <XAxis dataKey="range" stroke="#6B7280" style={{ fontSize: 9 }} />
                <YAxis stroke="#6B7280" style={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0B0D17", borderColor: "#1E2335", color: "#F3F4F6", fontSize: 11 }} />
                <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Hits Count" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
export default CacheAnalytics;
