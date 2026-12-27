import React from "react";
import type { ModelStats } from "../types";

export const Models: React.FC<{ initialModels: ModelStats[] }> = ({ initialModels }) => (
  <div className="space-y-6">
    <div>
      <h1 className="text-xl font-bold text-white tracking-wider">MODELS</h1>
      <p className="text-xs text-gray-400 mt-1">
        Hosted on NVIDIA NIM. Counts and latency cover this browser session.
      </p>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {initialModels.map(m => (
        <div key={m.id} className="bg-[#121520] border border-[#1E2335] hover:border-purple-500/40 rounded-lg p-5">
          <span className="text-[10px] font-bold text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded">
            {m.tier}
          </span>
          <h2 className="mt-3 text-sm font-mono text-gray-100 break-all">{m.name}</h2>
          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-[#1E2335]">
            <div>
              <span className="text-[10px] text-gray-500 uppercase font-bold block">Requests</span>
              <span className="font-mono text-gray-300">{m.requestsServed}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-500 uppercase font-bold block">Avg latency</span>
              <span className="font-mono text-emerald-400">
                {m.requestsServed ? `${m.avgLatencyMs} ms` : "—"}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);
export default Models;
