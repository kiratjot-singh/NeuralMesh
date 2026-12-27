import React, { useEffect, useState } from "react";

export const Benchmark: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    fetch("http://localhost:3000/api/v1/inference/stats")
      .then(r => r.json())
      .then(data => setRows(data.benchmark ?? []))
      .catch(() => setRows([]));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">BENCHMARKS</h1>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-400">No real results yet. Run: python benchmark\collect.py</p>
      ) : (
        <table className="w-full text-left text-sm bg-[#121520] border border-[#1E2335] rounded-lg">
          <thead className="text-gray-400">
            <tr>
              {["Tier", "Model", "Requests", "Avg latency", "P95", "Quality (AI-judged)"].map(h => (
                <th key={h} className="p-4">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.tier} className="border-t border-[#1E2335]">
                <td className="p-4">{r.tier}</td>
                <td className="p-4 font-mono">{r.model}</td>
                <td className="p-4">{r.requests}</td>
                <td className="p-4">{r.avgLatencyMs} ms</td>
                <td className="p-4">{r.p95LatencyMs} ms</td>
                <td className="p-4">{r.avgQuality}/10</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
export default Benchmark;
