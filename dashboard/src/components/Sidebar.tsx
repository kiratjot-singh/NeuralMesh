import React from "react";
import {
  BarChart3,
  Settings as SettingsIcon,
  Compass,
  MessageSquare,
  Plug
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const MENU_ITEMS = [
  { id: "home", label: "Dashboard & RAG", icon: <Compass className="w-4 h-4" /> },
  { id: "chatbot", label: "Chat", icon: <MessageSquare className="w-4 h-4" /> },
  { id: "mcp-tools", label: "MCP Tools", icon: <Plug className="w-4 h-4" /> },
  { id: "analytics", label: "Observability", icon: <BarChart3 className="w-4 h-4" /> },
  { id: "settings", label: "Settings", icon: <SettingsIcon className="w-4 h-4" /> },
];

const LogoMark = () => (
  <svg viewBox="0 0 48 48" className="w-5 h-5 fill-current" aria-hidden="true">
    <path d="M24 2c2.2 13.8 7.9 19.6 22 22-14.1 2.4-19.8 8.2-22 22-2.2-13.8-7.9-19.6-22-22 14.1-2.4 19.8-8.2 22-22Z" />
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  return (
    <aside className="lumora-sidebar w-64 bg-[#1f1f1f] border-r border-white/10 flex flex-col h-screen sticky top-0 text-white shrink-0">
      {/* Brand header */}
      <div className="p-6 border-b border-white/10 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center lumora-accent">
          <LogoMark />
        </div>
        <div>
          <span className="font-semibold text-lg text-white tracking-tight">NeuralMesh</span>
          <p className="text-[10px] lumora-accent font-medium tracking-widest uppercase">
            AI Studio
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {MENU_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-[#3b82f6] text-white"
                  : "text-white/65 hover:text-white hover:bg-white/10"
              }`}
              style={isActive ? { backgroundColor: "#3b82f6", color: "#ffffff" } : undefined}
            >
              <span className={isActive ? "text-white" : "text-white/50"}>
                {item.icon}
              </span>
              <span className={isActive ? "!text-white font-semibold" : "!text-white/80"}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-5 border-t border-white/10 text-[11px] text-white/45 space-y-1">
        <p className="font-medium text-white/65">Independent AI Gateway</p>
        <p>© 2026 NeuralMesh</p>
      </div>
    </aside>
  );
};

export default Sidebar;
