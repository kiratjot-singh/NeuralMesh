import React, { useState, useMemo, useEffect, useRef } from "react";
import type { LogMessage } from "../types";
import { fuzzyMatch } from "../services/search";
import { Terminal, Search, Trash2, Filter } from "lucide-react";

interface LogsProps {
  initialLogs: LogMessage[];
}

export const Logs: React.FC<LogsProps> = ({ initialLogs }) => {
  const [logs, setLogs] = useState<LogMessage[]>(initialLogs);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Sync logs when initialLogs updates from live simulation
  useEffect(() => {
    setLogs(initialLogs);
  }, [initialLogs]);

  // Filter logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const matchesSearch = fuzzyMatch(searchTerm, `${log.message} ${log.category} ${log.level}`);
      const matchesLevel = selectedLevel === "ALL" || log.level === selectedLevel;
      const matchesCategory = selectedCategory === "ALL" || log.category === selectedCategory;

      return matchesSearch && matchesLevel && matchesCategory;
    });
  }, [logs, searchTerm, selectedLevel, selectedCategory]);

  // Scroll to bottom on logs update
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [filteredLogs]);

  const clearLogs = () => {
    setLogs([]);
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider flex items-center space-x-2">
            <Terminal className="w-5 h-5 text-purple-400" />
            <span>REAL-TIME STREAMING LOGS</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">Live execution console output from gateway router and local LLM runtimes.</p>
        </div>
        <button
          onClick={clearLogs}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#1C2237] border border-[#2B3554] hover:bg-[#252E4B] text-gray-300 rounded text-xs font-semibold transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Console</span>
        </button>
      </div>

      {/* Toolbar Filters */}
      <div className="bg-[#121520] border border-[#1E2335] p-4 rounded-lg flex flex-col md:flex-row md:items-center space-y-4 md:space-y-0 md:space-x-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search logs (typos are OK)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-[#0B0D17] border border-[#1E2335] text-gray-200 rounded text-xs focus:border-purple-500 focus:outline-none"
          />
        </div>

        {/* Level filter */}
        <div className="flex items-center space-x-2">
          <Filter className="w-3.5 h-3.5 text-gray-500" />
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1.5 px-2 rounded text-xs focus:border-purple-500 focus:outline-none w-32"
          >
            <option value="ALL">All Levels</option>
            <option value="INFO">INFO</option>
            <option value="WARN">WARN</option>
            <option value="ERROR">ERROR</option>
          </select>
        </div>

        {/* Category filter */}
        <div className="flex items-center space-x-2">
          <Filter className="w-3.5 h-3.5 text-gray-500" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1.5 px-2 rounded text-xs focus:border-purple-500 focus:outline-none w-36"
          >
            <option value="ALL">All Categories</option>
            <option value="CACHE">CACHE</option>
            <option value="ROUTER">ROUTER</option>
            <option value="MODEL">MODEL</option>
            <option value="SEARCH">SEARCH</option>
            <option value="SYSTEM">SYSTEM</option>
            <option value="GATEWAY">GATEWAY</option>
          </select>
        </div>
      </div>

      {/* Terminal View */}
      <div className="bg-[#080911] border border-[#1E2335] rounded-lg p-5 font-mono text-xs overflow-hidden flex flex-col h-[480px]">
        {/* Terminal Header */}
        <div className="flex items-center justify-between border-b border-[#1E2335] pb-3 mb-4 text-gray-500 text-[10px] uppercase font-bold tracking-wider">
          <span>neuralmesh-gateway-stream</span>
          <span>Buffer: {filteredLogs.length} logs</span>
        </div>

        {/* Scrollable logs list */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-2">
          {filteredLogs.length === 0 ? (
            <div className="text-gray-600 text-center py-20 italic">No output logs match query filters.</div>
          ) : (
            filteredLogs.map((log) => {
              const isErr = log.level === "ERROR";
              const isWarn = log.level === "WARN";
              const levelColor = isErr ? "text-rose-400" : isWarn ? "text-amber-400" : "text-blue-400";
              const catColor = "text-purple-400";

              return (
                <div key={log.id} className="leading-relaxed hover:bg-[#121520]/40 py-0.5 rounded px-1 transition-colors">
                  <span className="text-gray-600">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{" "}
                  <span className={`font-bold ${levelColor}`}>[{log.level}]</span>{" "}
                  <span className={`font-bold ${catColor}`}>[{log.category}]</span>{" "}
                  <span className="text-gray-300">{log.message}</span>
                </div>
              );
            })
          )}
          <div ref={logsEndRef} />
        </div>
      </div>
    </div>
  );
};
export default Logs;
