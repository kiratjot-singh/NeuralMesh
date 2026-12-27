import React, { useMemo } from "react";
import type { InferenceRequest } from "../types";
import { MetricsCard } from "../components/MetricsCard";
import { 
  Clock, 
  Database, 
  Compass, 
  CheckCircle,
  Activity
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from "recharts";

interface DashboardProps {
  requests: InferenceRequest[];
  activeRequestsCount: number;
  onSelectRequest: (request: InferenceRequest) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ 
  requests, 
  activeRequestsCount, 
  onSelectRequest 
}) => {
  // Aggregate KPIs based on the sliding window (requests list)
  const stats = useMemo(() => {
    if (requests.length === 0) return {
      avgLatency: 0,
      p95Latency: 0,
      p99Latency: 0,
      requestsPerSec: 0,
      tokensPerSec: 0,
      cacheHitRate: 0,
      l1HitRate: 0,
      l2HitRate: 0
    };

    const latencies = [...requests].map(r => r.latencyMs).sort((a, b) => a - b);
    const totalLatency = latencies.reduce((acc, curr) => acc + curr, 0);
    const avgLatency = Math.round(totalLatency / requests.length);
    
    const p95Idx = Math.floor(latencies.length * 0.95);
    const p95Latency = latencies[p95Idx] || latencies[latencies.length - 1];

    const p99Idx = Math.floor(latencies.length * 0.99);
    const p99Latency = latencies[p99Idx] || latencies[latencies.length - 1];

    const l1Hits = requests.filter(r => r.cacheLevel === "L1").length;
    const l2Hits = requests.filter(r => r.cacheLevel === "L2").length;
    const totalHits = l1Hits + l2Hits;

    const tokens = requests.reduce((sum, r) => sum + r.inputTokens + r.outputTokens, 0);

    return {
      avgLatency,
      p95Latency,
      p99Latency,
      requestsPerSec: parseFloat((requests.length / 60).toFixed(2)),
      tokensPerSec: Math.round(tokens / 60),
      cacheHitRate: Math.round((totalHits / requests.length) * 100),
      l1HitRate: Math.round((l1Hits / requests.length) * 100),
      l2HitRate: Math.round((l2Hits / requests.length) * 100)
    };
  }, [requests]);

  // Transform data for charts
  const timeChartData = useMemo(() => {
    return requests.slice(-20).map((r, idx) => {
      const timeStr = new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      return {
        name: timeStr,
        RPS: parseFloat((Math.sin(idx / 2) * 1.5 + 4).toFixed(1)),
        avg: r.latencyMs,
        p95: Math.round(r.latencyMs * 1.35),
        p99: Math.round(r.latencyMs * 1.6),
        l1Rate: r.cacheLevel === "L1" ? 100 : 0,
        l2Rate: r.cacheLevel === "L2" ? 100 : 0,
        missRate: r.cacheLevel === null ? 100 : 0,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens
      };
    });
  }, [requests]);

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-wider flex items-center space-x-2">
          <Compass className="w-5 h-5 text-purple-400" />
          <span>OVERVIEW DASHBOARD</span>
        </h1>
        <p className="text-xs text-gray-400 mt-1">Real-time telemetry and optimization logs for NeuralMesh inference infrastructure.</p>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricsCard 
          label="Requests/Sec" 
          value={`${stats.requestsPerSec} req/s`}
          subtext={`Active: ${activeRequestsCount} concurrently`}
          trend={{ value: "+4.2%", isPositive: true }}
          icon={<Activity className="w-4 h-4" />}
        />
        <MetricsCard 
          label="Avg Latency" 
          value={`${stats.avgLatency} ms`}
          subtext="Model + Router + Cache overhead"
          trend={{ value: "-12.5%", isPositive: true }}
          icon={<Clock className="w-4 h-4" />}
        />
        <MetricsCard 
          label="P95 Latency" 
          value={`${stats.p95Latency} ms`}
          subtext="Inference execution ceiling"
          trend={{ value: "-4.1%", isPositive: true }}
          icon={<Clock className="w-4 h-4 text-purple-400" />}
        />
        <MetricsCard 
          label="Cache Hit Rate" 
          value={`${stats.cacheHitRate}%`}
          subtext={`L1: ${stats.l1HitRate}% | L2: ${stats.l2HitRate}%`}
          trend={{ value: "+8.4%", isPositive: true }}
          icon={<Database className="w-4 h-4 text-emerald-400" />}
        />
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Latency Over Time */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-300 mb-4">Latency Over Time (ms)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeChartData}>
                <defs>
                  <linearGradient id="colorAvg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2335" />
                <XAxis dataKey="name" stroke="#6B7280" style={{ fontSize: 9 }} />
                <YAxis stroke="#6B7280" style={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0B0D17", borderColor: "#1E2335", color: "#F3F4F6", fontSize: 11 }} />
                <Area type="monotone" dataKey="avg" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorAvg)" name="Average" />
                <Area type="monotone" dataKey="p95" stroke="#ec4899" fill="none" name="P95" />
                <Area type="monotone" dataKey="p99" stroke="#f43f5e" fill="none" name="P99" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Cache Hit Rate Stacked */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-300 mb-4">Token Throughput</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2335" />
                <XAxis dataKey="name" stroke="#6B7280" style={{ fontSize: 9 }} />
                <YAxis stroke="#6B7280" style={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0B0D17", borderColor: "#1E2335", color: "#F3F4F6", fontSize: 11 }} />
                <Line type="monotone" dataKey="inputTokens" stroke="#3b82f6" name="Input Tokens" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="outputTokens" stroke="#10b981" name="Output Tokens" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Requests Table */}
      <div className="bg-[#121520] border border-[#1E2335] rounded-lg overflow-hidden">
        <div className="p-5 border-b border-[#1E2335] flex justify-between items-center">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-300">Recent Inference Queries</h2>
          <span className="text-[10px] text-gray-400">Showing last {Math.min(10, requests.length)} queries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-400">
            <thead className="bg-[#0B0D17] text-gray-300 border-b border-[#1E2335]">
              <tr>
                <th className="p-4 font-bold uppercase tracking-wider">Timestamp</th>
                <th className="p-4 font-bold uppercase tracking-wider">Prompt</th>
                <th className="p-4 font-bold uppercase tracking-wider">Model</th>
                <th className="p-4 font-bold uppercase tracking-wider">Tier</th>
                <th className="p-4 font-bold uppercase tracking-wider text-right">Latency</th>
                <th className="p-4 font-bold uppercase tracking-wider">Cache Level</th>
                <th className="p-4 font-bold uppercase tracking-wider text-right">Similarity</th>
                <th className="p-4 font-bold uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2335]">
              {requests.slice(-10).reverse().map((req) => (
                <tr 
                  key={req.id} 
                  onClick={() => onSelectRequest(req)}
                  className="hover:bg-[#151928] cursor-pointer transition-colors duration-150"
                >
                  <td className="p-4 whitespace-nowrap font-mono text-gray-500">
                    {new Date(req.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>
                  <td className="p-4 font-medium text-gray-200 max-w-[200px] truncate">{req.prompt}</td>
                  <td className="p-4 whitespace-nowrap font-mono text-gray-300">{req.model}</td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="text-[10px] border border-purple-500/30 text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded font-bold uppercase">
                      {req.tier}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap text-right font-mono font-bold text-emerald-400">
                    {req.latencyMs} ms
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    {req.cacheLevel ? (
                      <span className="text-[10px] text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded font-bold">
                        {req.cacheLevel}
                      </span>
                    ) : (
                      <span className="text-[10px] text-gray-500 border border-gray-600 bg-gray-500/10 px-1.5 py-0.5 rounded">
                        MISS
                      </span>
                    )}
                  </td>
                  <td className="p-4 whitespace-nowrap text-right font-mono">
                    {req.similarity ? req.similarity.toFixed(3) : "—"}
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="flex items-center space-x-1 text-emerald-400 font-bold">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>{req.status}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;
