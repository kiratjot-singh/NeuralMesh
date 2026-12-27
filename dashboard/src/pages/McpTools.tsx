import React, { useState } from "react";
import { Plug, FolderOpen, GitBranch, CheckCircle2, ShieldCheck, X } from "lucide-react";
import { API_BASE } from "../config";

export interface McpServer {
  id: string;
  name: string;
  url: string;
  description: string;
  enabled: boolean;
}

export const DEFAULT_MCP_SERVERS: McpServer[] = [];

interface CatalogPlugin {
  id: string;
  name: string;
  description: string;
  url: string;
  permissionNote: string;
  needsToken?: boolean;
  icon: React.ReactNode;
}

const PLUGIN_CATALOG: CatalogPlugin[] = [
  {
    id: "filesystem",
    name: "Filesystem",
    description: "List visible files and create .txt, .md, .csv, or .json files on your Desktop.",
    url: `${API_BASE}/api/v1/mcp/filesystem`,
    permissionNote: "Allow NeuralMesh Chat to access your Desktop folder (sandboxed, never overwrites existing files).",
    icon: <FolderOpen className="w-5 h-5 text-cyan-400" />
  },
  {
    id: "github",
    name: "GitHub",
    description: "List your recently updated repositories using a Personal Access Token.",
    url: `${API_BASE}/api/v1/mcp/github`,
    permissionNote: "Authorize NeuralMesh to access your GitHub repositories using a token.",
    needsToken: true,
    icon: <GitBranch className="w-5 h-5 text-purple-400" />
  }
];

interface McpToolsProps {
  servers: McpServer[];
  setServers: React.Dispatch<React.SetStateAction<McpServer[]>>;
}

export const McpTools: React.FC<McpToolsProps> = ({ servers, setServers }) => {
  const [authPlugin, setAuthPlugin] = useState<CatalogPlugin | null>(null);
  const [token, setToken] = useState("");

  const isConnected = (pluginId: string) =>
    servers.some((s) => s.id === pluginId);

  const handleConfirmConnect = () => {
    if (!authPlugin) return;
    setServers((prev) => {
      const exists = prev.some((s) => s.id === authPlugin.id);
      if (exists) {
        return prev.map((s) =>
          s.id === authPlugin.id ? { ...s, enabled: true } : s
        );
      }
      return [
        ...prev,
        {
          id: authPlugin.id,
          name: authPlugin.name,
          url: authPlugin.url,
          description: authPlugin.description,
          enabled: true
        }
      ];
    });
    if (authPlugin.needsToken && token.trim()) {
      try {
        localStorage.setItem(`neuralmesh_mcp_token_${authPlugin.id}`, token.trim());
      } catch {
        // Ignore storage errors
      }
    }
    setToken("");
    setAuthPlugin(null);
  };

  const handleDisconnect = (pluginId: string) => {
    setServers((prev) => prev.filter((s) => s.id !== pluginId));
    try {
      localStorage.removeItem(`neuralmesh_mcp_token_${pluginId}`);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Plug className="w-5 h-5 text-cyan-400" />
          <span>Plugins & MCP</span>
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          Choose a plugin, review permissions, and connect it with one click — just like ChatGPT.
        </p>
      </div>

      {/* Plugin cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLUGIN_CATALOG.map((plugin) => {
          const connected = isConnected(plugin.id);
          return (
            <div
              key={plugin.id}
              className="bg-[#121520] border border-[#1E2335] rounded-xl p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-[#0B0D17] border border-[#1E2335] flex items-center justify-center">
                    {plugin.icon}
                  </div>
                  {connected && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      Connected
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">{plugin.name}</h2>
                  <p className="text-xs text-gray-400 mt-1">{plugin.description}</p>
                </div>
              </div>

              {connected ? (
                <button
                  onClick={() => handleDisconnect(plugin.id)}
                  className="w-full py-2 rounded-lg bg-[#0B0D17] border border-[#1E2335] hover:border-red-500/50 text-xs font-medium text-gray-300 hover:text-red-400 transition-colors"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={() => setAuthPlugin(plugin)}
                  className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white transition-colors"
                >
                  Connect
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Permission / Auth Modal */}
      {authPlugin && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121520] border border-[#1E2335] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0B0D17] border border-[#1E2335] flex items-center justify-center">
                  {authPlugin.icon}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Connect {authPlugin.name}</h3>
                  <p className="text-xs text-gray-400">Authorization required</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setAuthPlugin(null);
                  setToken("");
                }}
                className="text-gray-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0B0D17] border border-[#1E2335] flex items-start gap-2.5 text-xs text-gray-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{authPlugin.permissionNote}</span>
            </div>

            {authPlugin.needsToken && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-300 block">
                  Personal Access Token
                </label>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0D17] border border-[#1E2335] text-xs font-mono text-gray-200 focus:border-purple-500 focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setAuthPlugin(null);
                  setToken("");
                }}
                className="px-4 py-2 rounded-lg bg-[#0B0D17] border border-[#1E2335] text-xs text-gray-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmConnect}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white"
              >
                Allow & Connect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default McpTools;
