import React, { useState, useMemo } from "react";
import type { InferenceRequest } from "../types";
import { fuzzyMatch } from "../services/search";
import { 
  Search, 
  Download, 
  ChevronDown, 
  ChevronUp, 
  Activity, 
  Eye,
  Filter,
  Clock,
  Database
} from "lucide-react";

interface InferenceMonitorProps {
  requests: InferenceRequest[];
  onSelectRequest: (request: InferenceRequest) => void;
}

export const InferenceMonitor: React.FC<InferenceMonitorProps> = ({ 
  requests, 
  onSelectRequest 
}) => {
  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModel, setSelectedModel] = useState("ALL");
  const [selectedTier, setSelectedTier] = useState("ALL");
  const [selectedCache, setSelectedCache] = useState("ALL");
  
  // Expanded row ID
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      const matchesSearch = fuzzyMatch(searchTerm, `${r.prompt} ${r.response} ${r.id} ${r.model}`);
      
      const matchesModel = selectedModel === "ALL" || r.model === selectedModel;
      const matchesTier = selectedTier === "ALL" || r.tier === selectedTier;
      
      let matchesCache = true;
      if (selectedCache === "HIT") {
        matchesCache = r.cacheHit;
      } else if (selectedCache === "L1") {
        matchesCache = r.cacheLevel === "L1";
      } else if (selectedCache === "L2") {
        matchesCache = r.cacheLevel === "L2";
      } else if (selectedCache === "MISS") {
        matchesCache = !r.cacheHit;
      }

      return matchesSearch && matchesModel && matchesTier && matchesCache;
    });
  }, [requests, searchTerm, selectedModel, selectedTier, selectedCache]);

  // Paginated request items
  const paginatedRequests = useMemo(() => {
    const startIdx = (currentPage - 1) * itemsPerPage;
    return filteredRequests.slice().reverse().slice(startIdx, startIdx + itemsPerPage);
  }, [filteredRequests, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / itemsPerPage));

  // Export to CSV helper
  const exportToCSV = () => {
    const headers = [
      "ID", "Timestamp", "Prompt", "Response", "Tier", "Model", 
      "Latency (ms)", "Queue Time (ms)", "Generation Time (ms)", 
      "Input Tokens", "Output Tokens", "Memory Delta (Mb)", 
      "Cache Level", "Similarity", "Status"
    ];

    const rows = filteredRequests.map(r => [
      r.id,
      r.timestamp,
      `"${r.prompt.replace(/"/g, '""')}"`,
      `"${r.response.replace(/"/g, '""')}"`,
      r.tier,
      r.model,
      r.latencyMs,
      r.queueTimeMs,
      r.generationTimeMs,
      r.inputTokens,
      r.outputTokens,
      r.memoryDeltaMb,
      r.cacheLevel || "MISS",
      r.similarity || "",
      r.status
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `neuralmesh_inference_logs_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleExpandRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent opening details drawer
    setExpandedRowId(expandedRowId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider flex items-center space-x-2">
            <Activity className="w-5 h-5 text-purple-400" />
            <span>INFERENCE MONITOR</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">Detailed real-time logs and parameters for every running model execution.</p>
        </div>
        <button
          onClick={exportToCSV}
          className="mt-3 md:mt-0 flex items-center space-x-2 px-3 py-1.5 bg-[#1C2237] border border-[#2B3554] text-gray-300 rounded text-xs font-semibold transition-colors"
        >
          <Download className="w-4.5 h-4.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-[#121520] border border-[#1E2335] p-4 rounded-lg grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-center">
        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search prompt, answer, ID..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-4 py-1.5 bg-[#0B0D17] border border-[#1E2335] text-gray-200 rounded text-xs focus:border-purple-500 focus:outline-none"
          />
        </div>

        {/* Model Filter */}
        <div className="flex items-center space-x-2">
          <Filter className="w-3.5 h-3.5 text-gray-500" />
          <select
            value={selectedModel}
            onChange={(e) => { setSelectedModel(e.target.value); setCurrentPage(1); }}
            className="w-full bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1.5 px-2 rounded text-xs focus:border-purple-500 focus:outline-none"
          >
            <option value="ALL">All Models</option>
            <option value="nvidia/nemotron-3.5-lightning-30b-a3b">Nemotron 3.5 Lightning</option>
            <option value="poolside/laguna-xs-2.1">Laguna XS</option>
            <option value="nvidia/nemotron-3.5-super-vl-120b-a12b">Nemotron 3.5 Super</option>
          </select>
        </div>

        {/* Tier Filter */}
        <div className="flex items-center space-x-2">
          <Clock className="w-3.5 h-3.5 text-gray-500" />
          <select
            value={selectedTier}
            onChange={(e) => { setSelectedTier(e.target.value); setCurrentPage(1); }}
            className="w-full bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1.5 px-2 rounded text-xs focus:border-purple-500 focus:outline-none"
          >
            <option value="ALL">All Tiers</option>
            <option value="FAST">FAST</option>
            <option value="BALANCED">BALANCED</option>
            <option value="PREMIUM">PREMIUM</option>
          </select>
        </div>

        {/* Cache Level Filter */}
        <div className="flex items-center space-x-2">
          <Database className="w-3.5 h-3.5 text-gray-500" />
          <select
            value={selectedCache}
            onChange={(e) => { setSelectedCache(e.target.value); setCurrentPage(1); }}
            className="w-full bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1.5 px-2 rounded text-xs focus:border-purple-500 focus:outline-none"
          >
            <option value="ALL">All Caching</option>
            <option value="HIT">Cache Hits</option>
            <option value="L1">L1 Only</option>
            <option value="L2">L2 Only</option>
            <option value="MISS">Cache Misses</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-[#121520] border border-[#1E2335] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-400">
            <thead className="bg-[#0B0D17] text-gray-300 border-b border-[#1E2335]">
              <tr>
                <th className="p-4 w-8"></th>
                <th className="p-4">Timestamp</th>
                <th className="p-4">ID</th>
                <th className="p-4">Prompt</th>
                <th className="p-4">Model</th>
                <th className="p-4">Tier</th>
                <th className="p-4 text-right">Latency</th>
                <th className="p-4">Cache Hit</th>
                <th className="p-4 text-right">Tokens</th>
                <th className="p-4 text-right">Mem Delta</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2335]">
              {paginatedRequests.map((req) => {
                const isExpanded = expandedRowId === req.id;
                return (
                  <React.Fragment key={req.id}>
                    <tr 
                      className={`hover:bg-[#151928] cursor-pointer transition-colors ${
                        isExpanded ? "bg-[#141825]" : ""
                      }`}
                      onClick={() => onSelectRequest(req)}
                    >
                      {/* Dropdown Toggle */}
                      <td className="p-4 text-center">
                        <button
                          onClick={(e) => toggleExpandRow(req.id, e)}
                          className="p-1 hover:bg-[#1C2237] text-gray-400 rounded"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>{isExpanded ? "Less" : "More"}</span>
                        </button>
                      </td>
                      <td className="p-4 font-mono whitespace-nowrap text-gray-500">
                        {new Date(req.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="p-4 font-mono text-gray-300 whitespace-nowrap">{req.id}</td>
                      <td className="p-4 max-w-[240px] truncate text-gray-200">{req.prompt}</td>
                      <td className="p-4 whitespace-nowrap text-gray-300 font-mono">{req.model}</td>
                      <td className="p-4 whitespace-nowrap">
                        <span className="text-[9px] border border-purple-500/20 text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded font-bold uppercase">
                          {req.tier}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                        {req.latencyMs} ms
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        {req.cacheHit ? (
                          <span className="text-[9px] text-emerald-400 border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 rounded font-bold">
                            HIT ({req.cacheLevel})
                          </span>
                        ) : (
                          <span className="text-[9px] text-gray-500 border border-gray-600 bg-gray-500/10 px-1.5 py-0.5 rounded font-bold">
                            MISS
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right font-mono whitespace-nowrap">
                        {req.inputTokens + req.outputTokens}
                      </td>
                      <td className="p-4 text-right font-mono whitespace-nowrap">
                        {req.memoryDeltaMb > 0 ? `+${req.memoryDeltaMb} MB` : "—"}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <button
                          onClick={(e) => { e.stopPropagation(); onSelectRequest(req); }}
                          className="flex items-center space-x-1 text-purple-400 hover:text-purple-300 font-bold hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>

                    {/* Expandable row */}
                    {isExpanded && (
                      <tr>
                        <td colSpan={11} className="bg-[#0B0D17]/50 p-6 border-y border-[#1E2335]">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-gray-400">
                            <div>
                              <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold block mb-2">Full Input Prompt</span>
                              <pre className="p-3 bg-[#080911] border border-[#1E2335] rounded font-mono text-gray-300 whitespace-pre-wrap max-h-[140px] overflow-y-auto">
                                {req.prompt}
                              </pre>
                            </div>
                            <div>
                              <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold block mb-2">Optimized Output Response</span>
                              <pre className="p-3 bg-[#080911] border border-[#1E2335] rounded font-mono text-gray-300 whitespace-pre-wrap max-h-[140px] overflow-y-auto">
                                {req.response}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        <div className="bg-[#0B0D17] px-6 py-4 flex items-center justify-between border-t border-[#1E2335]">
          <span className="text-xs text-gray-500">
            Showing <span className="text-gray-300 font-semibold">{filteredRequests.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}</span> to{" "}
            <span className="text-gray-300 font-semibold">{Math.min(currentPage * itemsPerPage, filteredRequests.length)}</span> of{" "}
            <span className="text-gray-300 font-semibold">{filteredRequests.length}</span> queries
          </span>
          <div className="flex space-x-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 bg-[#121520] border border-[#1E2335] hover:bg-[#1C2237] disabled:opacity-40 disabled:hover:bg-[#121520] text-gray-300 text-xs font-semibold rounded transition-colors"
            >
              Previous
            </button>
            <span className="text-xs text-gray-400 font-medium self-center px-2">Page {currentPage} of {totalPages}</span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 bg-[#121520] border border-[#1E2335] hover:bg-[#1C2237] disabled:opacity-40 disabled:hover:bg-[#121520] text-gray-300 text-xs font-semibold rounded transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default InferenceMonitor;
