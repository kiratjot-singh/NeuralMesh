import React from "react";
import { Sliders, HelpCircle, Database, Compass, BarChart } from "lucide-react";

interface SettingsProps {
  similarityThreshold: number;
  setSimilarityThreshold: (val: number) => void;
  l1MaxSize: number;
  setL1MaxSize: (val: number) => void;
  defaultTier: "FAST" | "BALANCED" | "PREMIUM";
  setDefaultTier: (val: "FAST" | "BALANCED" | "PREMIUM") => void;
  theme: "dark" | "light";
  setTheme: (val: "dark" | "light") => void;
  benchmarkOptions: {
    warmupRequests: number;
    measuredRequests: number;
    concurrency: number;
  };
  setBenchmarkOptions: (val: any) => void;
}

export const Settings: React.FC<SettingsProps> = ({
  similarityThreshold,
  setSimilarityThreshold,
  l1MaxSize,
  setL1MaxSize,
  defaultTier,
  setDefaultTier,
  theme,
  setTheme,
  benchmarkOptions,
  setBenchmarkOptions
}) => {

  const handleBenchmarkChange = (key: string, value: number) => {
    setBenchmarkOptions((prev: any) => ({
      ...prev,
      [key]: value
    }));
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider flex items-center space-x-2">
            <Sliders className="w-5 h-5 text-purple-400" />
            <span>PLATFORM SETTINGS</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">Configure threshold indices, caching bounds, and diagnostic evaluation parameters.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cache Settings */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg space-y-6">
          <div className="flex items-center space-x-2 border-b border-[#1E2335] pb-3">
            <Database className="w-4.5 h-4.5 text-purple-400" />
            <h2 className="text-xs font-bold uppercase text-white tracking-wider">L1 / L2 Optimization Caches</h2>
          </div>

          {/* Similarity threshold */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-gray-300 flex items-center">
                <span>L2 Cosine Similarity Threshold</span>
                <span className="cursor-help text-gray-500 hover:text-gray-400" title="Minimum cosine similarity required for L2 semantic cache hits">
                  <HelpCircle className="w-3.5 h-3.5 ml-1 inline-block" />
                </span>
              </label>
              <span className="text-xs font-mono font-bold text-purple-400">{similarityThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="1.0"
              step="0.01"
              value={similarityThreshold}
              onChange={(e) => setSimilarityThreshold(parseFloat(e.target.value))}
              className="w-full h-1 bg-[#1F2937] rounded-lg appearance-none cursor-pointer accent-purple-500"
            />
            <div className="flex justify-between text-[10px] text-gray-500 font-medium">
              <span>0.50 (Loose semantic match)</span>
              <span>1.00 (Exact match only)</span>
            </div>
          </div>

          {/* L1 Cache Max Size */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-300 block">L1 In-Memory Max Capacity</label>
            <input
              type="number"
              value={l1MaxSize}
              onChange={(e) => setL1MaxSize(Math.max(1, parseInt(e.target.value) || 0))}
              className="w-full max-w-[200px] px-3 py-1.5 bg-[#0B0D17] border border-[#1E2335] text-gray-200 rounded text-xs focus:border-purple-500 focus:outline-none font-mono"
            />
            <p className="text-[10px] text-gray-500">Maximum cache entries before LRU eviction triggers.</p>
          </div>
        </div>

        {/* Router & Workspace Settings */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg space-y-6">
          <div className="flex items-center space-x-2 border-b border-[#1E2335] pb-3">
            <Compass className="w-4.5 h-4.5 text-indigo-400" />
            <h2 className="text-xs font-bold uppercase text-white tracking-wider">Inference Routing & UI</h2>
          </div>

          {/* Default Routing Tier */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-300 block">Default Fallback Tier</label>
            <select
              value={defaultTier}
              onChange={(e) => setDefaultTier(e.target.value as any)}
              className="bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1.5 px-3 rounded text-xs focus:border-purple-500 focus:outline-none w-full max-w-[200px]"
            >
              <option value="FAST">FAST (Nemotron 3.5 Lightning)</option>
              <option value="BALANCED">BALANCED (Laguna XS)</option>
              <option value="PREMIUM">PREMIUM (Nemotron 3.5 Super)</option>
            </select>
          </div>
        </div>

        {/* Benchmark Settings */}
        <div className="bg-[#121520] border border-[#1E2335] p-5 rounded-lg space-y-6 lg:col-span-2">
          <div className="flex items-center space-x-2 border-b border-[#1E2335] pb-3">
            <BarChart className="w-4.5 h-4.5 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase text-white tracking-wider">Benchmark Diagnostic Config</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-300 block">Warm-up Iterations</label>
              <input
                type="number"
                value={benchmarkOptions.warmupRequests}
                onChange={(e) => handleBenchmarkChange("warmupRequests", Math.max(1, parseInt(e.target.value) || 0))}
                className="w-full px-3 py-1.5 bg-[#0B0D17] border border-[#1E2335] text-gray-200 rounded text-xs focus:border-purple-500 focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-300 block">Measured Queries</label>
              <input
                type="number"
                value={benchmarkOptions.measuredRequests}
                onChange={(e) => handleBenchmarkChange("measuredRequests", Math.max(1, parseInt(e.target.value) || 0))}
                className="w-full px-3 py-1.5 bg-[#0B0D17] border border-[#1E2335] text-gray-200 rounded text-xs focus:border-purple-500 focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-300 block">Concurrency Limit</label>
              <input
                type="number"
                value={benchmarkOptions.concurrency}
                onChange={(e) => handleBenchmarkChange("concurrency", Math.max(1, parseInt(e.target.value) || 0))}
                className="w-full px-3 py-1.5 bg-[#0B0D17] border border-[#1E2335] text-gray-200 rounded text-xs focus:border-purple-500 focus:outline-none font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Save Button mock */}
      <p className="text-xs text-gray-400 pt-4">These settings apply to this screen only; they don’t change the server yet.</p>
    </div>
  );
};
export default Settings;
