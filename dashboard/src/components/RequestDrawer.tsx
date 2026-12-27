import React from "react";
import { X, Clock, HelpCircle, FileText } from "lucide-react";
import type { InferenceRequest } from "../types";

interface RequestDrawerProps {
  request: InferenceRequest | null;
  onClose: () => void;
}

export const RequestDrawer: React.FC<RequestDrawerProps> = ({ request, onClose }) => {
  if (!request) return null;

  const timelineSteps = [
    { name: "Router Decision", time: request.routerDecisionTimeMs, color: "bg-blue-500" },
    { name: "Embedding Time", time: request.embeddingTimeMs, color: "bg-purple-500" },
    { name: "Vector Search", time: request.vectorSearchTimeMs, color: "bg-indigo-500" },
    { name: "SQLite Lookup", time: request.sqliteLookupTimeMs, color: "bg-teal-500" },
    { name: "Queue Time", time: request.queueTimeMs, color: "bg-amber-500" },
    { name: "Model Load", time: request.modelLoadTimeMs, color: "bg-orange-500" },
    { name: "Generation", time: request.generationTimeMs, color: "bg-fuchsia-500" },
    { name: "Serialization", time: request.serializationTimeMs, color: "bg-pink-500" },
  ].filter(step => step.time > 0);

  return (
    <div className="fixed inset-y-0 right-0 w-[450px] bg-[#0E111A] border-l border-[#191D2F] shadow-2xl z-50 flex flex-col text-gray-200 transition-all duration-300 animate-slide-in">
      {/* Header */}
      <div className="p-6 border-b border-[#191D2F] flex justify-between items-center bg-[#0B0D17]">
        <div>
          <h2 className="text-sm font-bold text-white tracking-wider flex items-center space-x-2">
            <span>REQUEST DETAIL</span>
            <span className="text-[10px] bg-purple-600/10 border border-purple-500/30 text-purple-400 font-semibold px-1.5 py-0.5 rounded">
              {request.id}
            </span>
          </h2>
          <p className="text-[10px] text-gray-400 mt-1">{new Date(request.timestamp).toLocaleString()}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-[#151928] text-gray-400 hover:text-gray-200 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Meta Grid */}
        <div className="grid grid-cols-2 gap-4 bg-[#0B0D17] border border-[#1E2335] p-4 rounded-lg">
          <div>
            <span className="text-[10px] text-gray-400 block uppercase font-bold tracking-wider">Model</span>
            <span className="text-xs font-semibold text-white">{request.model}</span>
          </div>
          <div>
            <span className="text-[10px] text-gray-400 block uppercase font-bold tracking-wider">Tier</span>
            <span className="text-xs font-semibold text-purple-400">{request.tier}</span>
          </div>
          <div className="mt-2">
            <span className="text-[10px] text-gray-400 block uppercase font-bold tracking-wider">Cache Status</span>
            <span className="text-xs font-semibold flex items-center space-x-1">
              <span className={`h-1.5 w-1.5 rounded-full ${request.cacheHit ? "bg-emerald-500" : "bg-rose-500"}`}></span>
              <span>{request.cacheHit ? `Hit (${request.cacheLevel})` : "Miss"}</span>
            </span>
          </div>
          <div className="mt-2">
            <span className="text-[10px] text-gray-400 block uppercase font-bold tracking-wider">Latency</span>
            <span className="text-xs font-semibold text-emerald-400">{request.latencyMs} ms</span>
          </div>
        </div>

        {/* Router Decision Rationale */}
        {request.routerPrediction && (
          <div className="bg-[#0B0D17] border border-purple-500/30 p-4 rounded-lg space-y-2">
            <span className="text-[10px] font-bold text-purple-300 uppercase tracking-widest block">
              Router Decision Rationale
            </span>
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">Confidence:</span>
              <span className="font-mono font-bold text-emerald-400">
                {Math.round(request.routerPrediction.confidence * 100)}%
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-gray-400 block">Trigger Features:</span>
              <div className="flex flex-wrap gap-1">
                {request.routerPrediction.topFeatures.map((tag) => (
                  <span key={tag} className="text-[9px] bg-[#1E2335] text-purple-300 px-1.5 py-0.5 rounded font-mono">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Prompt */}
        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center mb-2">
            <HelpCircle className="w-3.5 h-3.5 mr-1 text-purple-400" /> PROMPT
          </label>
          <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded text-xs leading-relaxed text-gray-300 font-mono max-h-[120px] overflow-y-auto">
            {request.prompt}
          </div>
        </div>

        {/* Response */}
        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center mb-2">
            <FileText className="w-3.5 h-3.5 mr-1 text-emerald-400" /> RESPONSE
          </label>
          <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded text-xs leading-relaxed text-gray-300 max-h-[160px] overflow-y-auto whitespace-pre-wrap">
            {request.response}
          </div>
        </div>

        {/* Execution Timeline */}
        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center mb-4">
            <Clock className="w-3.5 h-3.5 mr-1 text-blue-400" /> PIPELINE LATENCY TIMELINE
          </label>
          <div className="space-y-3 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[2px] before:bg-[#1E2335]">
            {timelineSteps.map((step, idx) => (
              <div key={idx} className="flex items-center space-x-3 text-xs pl-6 relative">
                <span className={`absolute left-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${step.color}`}></span>
                <span className="text-gray-400 font-medium w-36">{step.name}</span>
                <span className="text-gray-200 font-semibold">{step.time} ms</span>
              </div>
            ))}
            <div className="flex items-center space-x-3 text-xs pl-6 pt-2 border-t border-[#191D2F] font-bold">
              <span className="text-gray-300 w-36">Total Latency</span>
              <span className="text-emerald-400">{request.latencyMs} ms</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default RequestDrawer;
