import React, { useState, useRef, useEffect } from "react";
import { Send, Square, Cpu, Database, Clock, Sparkles, MessageSquare, AlertCircle, ArrowDown, Plug } from "lucide-react";
import type { InferenceRequest } from "../types";
import type { McpServer } from "./McpTools";

export interface ChatMessage {
  sender: "user" | "bot";
  text: string;
  timestamp: Date;
  telemetry?: InferenceRequest;
}

interface ChatbotProps {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  ragSourceCount?: number;
  mcpServers?: McpServer[];
  onToggleMcp?: (id: string) => void;
  onOpenMcp?: () => void;
  onSendRequest: (
    prompt: string,
    tier: "AUTO" | "FAST" | "BALANCED" | "PREMIUM",
    onToken: (token: string) => void
  ) => Promise<InferenceRequest | null>;
}

export const Chatbot: React.FC<ChatbotProps> = ({
  messages,
  setMessages,
  onSendRequest,
  ragSourceCount = 0,
  mcpServers = [],
  onToggleMcp,
  onOpenMcp
}) => {
  const [inputValue, setInputValue] = useState("");
  const [selectedTier, setSelectedTier] = useState<"AUTO" | "FAST" | "BALANCED" | "PREMIUM">("AUTO");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const stoppedRef = useRef(false);
  
  const lastMsg = messages[messages.length - 1];
  const isStreaming = lastMsg && lastMsg.sender === "bot" && !lastMsg.telemetry;
  const showLoading = loading && !isStreaming;
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [userScrolledUp, setUserScrolledUp] = useState<boolean>(false);

  // Detect scroll position to check if user manually scrolled up
  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const isAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 80;
    setUserScrolledUp(!isAtBottom);
  };

  // Auto-scroll to bottom of chat history ONLY if user has not scrolled up
  useEffect(() => {
    if (!userScrolledUp) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, userScrolledUp]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || loading) return;

    const userPrompt = inputValue.trim();
    setInputValue("");
    setErrorMsg(null);
    stoppedRef.current = false;
    setUserScrolledUp(false); // Reset to bottom on new message

    // Add user message to history
    const userMessage: ChatMessage = {
      sender: "user",
      text: userPrompt,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);
    setLoading(true);

    try {
      // Call external handler to make the API request and store telemetry
      const telemetry = await onSendRequest(userPrompt, selectedTier, (token) => {
        if (stoppedRef.current) return;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last && last.sender === "bot") {
            return [...prev.slice(0, -1), { ...last, text: last.text + token }];
          } else {
            return [...prev, { sender: "bot", text: token, timestamp: new Date() }];
          }
        });
      });
      
      if (telemetry) {
        // Ensure last bot message text is fully updated and mapped with final telemetry
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last && last.sender === "bot") {
            return [...prev.slice(0, -1), { ...last, telemetry }];
          }
          return prev;
        });
      } else {
        throw new Error("Empty response or server error");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Failed to reach the backend. Check that the gateway and inference service are running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)] min-h-[420px]">
      {/* Left 2 Columns: Chat Workspace */}
      <div className="lg:col-span-2 bg-[#121520] border border-[#1E2335] rounded-lg overflow-hidden flex flex-col h-full">
        {/* Chat Header */}
        <div className="p-4 border-b border-[#1E2335] flex items-center justify-between bg-[#0B0D17]">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-5 h-5 text-purple-400" />
            <div>
              <h2 className="text-xs font-bold uppercase text-white tracking-wider">Live Inference Playground</h2>
              <p className="text-[10px] text-gray-400">
                {ragSourceCount > 0
                  ? `RAG active: answering from ${ragSourceCount} source${ragSourceCount === 1 ? "" : "s"} added on the dashboard.`
                  : "No RAG sources yet — add files or text on Dashboard & RAG."}
              </p>
            </div>
          </div>

          {/* Tier Selector */}
          <div className="flex items-center space-x-2">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Tier:</span>
            <select
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value as any)}
              className="bg-[#0B0D17] border border-[#1E2335] text-gray-300 py-1 px-2 rounded text-xs focus:border-purple-500 focus:outline-none"
            >
              <option value="AUTO">⚡ AUTO (ML Router)</option>
              <option value="FAST">FAST (Nemotron 3.5 Lightning)</option>
              <option value="BALANCED">BALANCED (Laguna XS)</option>
              <option value="PREMIUM">PREMIUM (Nemotron 3.5 Super)</option>
            </select>
          </div>
        </div>

        {/* Messages scrolling view */}
        <div 
          ref={messagesContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-5 space-y-4 relative"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-12 h-12 bg-purple-600/10 border border-purple-500/20 text-purple-400 flex items-center justify-center rounded-full">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300">NeuralMesh Chatbox</h3>
              <p className="text-[11px] text-gray-500 max-w-sm">
                Submit a prompt. The dynamic router will evaluate input context weights, check L1/L2 caches, and request NIM inference.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.sender === "user";
              return (
                <div key={idx} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-lg p-3 text-xs leading-relaxed ${
                    isUser 
                      ? "bg-purple-600 text-white shadow-md shadow-purple-600/10" 
                      : "bg-[#0B0D17] border border-[#1E2335] text-gray-200"
                  }`}>
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                    
                    {/* Timestamp */}
                    <div className={`text-[9px] mt-1 text-right ${isUser ? "text-purple-200" : "text-gray-500"}`}>
                      {msg.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {showLoading && (
            <div className="flex justify-start">
              <div className="bg-[#0B0D17] border border-[#1E2335] text-gray-400 rounded-lg p-3 text-xs flex items-center space-x-2">
                <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-500">Routing & Evaluating...</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-lg text-[11px] flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div ref={messagesEndRef} />

          {/* Floating Scroll to Bottom Button */}
          {userScrolledUp && (
            <button
              onClick={() => {
                setUserScrolledUp(false);
                messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="sticky bottom-2 left-1/2 -translate-x-1/2 bg-purple-600/90 hover:bg-purple-500 text-white text-xs px-3 py-1.5 rounded-full shadow-lg backdrop-blur transition-all flex items-center space-x-1.5 font-semibold border border-purple-400/30 z-20"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Scroll to bottom</span>
            </button>
          )}
        </div>

        {/* Active MCP tools bar */}
        {mcpServers.length > 0 && (
          <div className="px-4 py-2 border-t border-[#1E2335] bg-[#0B0D17]/80 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
              <Plug className="w-3 h-3 text-cyan-400" />
              Tools:
            </span>
            {mcpServers.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onToggleMcp?.(tool.id)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                  tool.enabled
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                    : "bg-[#121520] text-gray-500 border-[#1E2335] hover:text-gray-300"
                }`}
                title={tool.description}
              >
                {tool.enabled ? "● " : ""}{tool.name}
              </button>
            ))}
            {onOpenMcp && (
              <button
                type="button"
                onClick={onOpenMcp}
                className="ml-auto text-[10px] text-cyan-400 hover:text-cyan-300"
              >
                Manage →
              </button>
            )}
          </div>
        )}

        {/* Input form */}
        <form onSubmit={handleSend} className="sticky bottom-0 p-4 border-t border-[#1E2335] bg-[#0B0D17] flex space-x-3">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={loading}
            placeholder="Type your question…"
            className="flex-1 bg-[#121520] border border-[#1E2335] text-gray-200 rounded px-3 py-2 text-xs focus:border-purple-500 focus:outline-none placeholder-gray-600"
          />
          {loading ? (
            <button
              type="button"
              onClick={() => {
                stoppedRef.current = true;
                setLoading(false);
              }}
              className="px-4 py-2 bg-[#3d3d3d] hover:bg-[#525252] text-white rounded-full text-xs font-bold transition-colors flex items-center space-x-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!inputValue.trim()}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-600/35 text-white rounded-full text-xs font-bold transition-colors flex items-center space-x-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          )}
        </form>
      </div>

      {/* Right 1 Column: Telemetry panel of last response */}
      <div className="bg-[#121520] border border-[#1E2335] rounded-lg p-5 flex flex-col h-full overflow-y-auto">
        <h3 className="text-xs font-bold uppercase text-white tracking-wider border-b border-[#1E2335] pb-3 mb-4 flex items-center space-x-1.5">
          <Cpu className="w-4 h-4 text-purple-400" />
          <span>Real-time Telemetry</span>
        </h3>

        {/* Fetch last message telemetry */}
        {(() => {
          const lastBotMsg = [...messages].reverse().find(msg => msg.sender === "bot");
          const telemetry = lastBotMsg?.telemetry;

          if (!telemetry) {
            return (
              <div className="flex-1 flex items-center justify-center text-center p-4 text-xs text-gray-600 italic">
                Send a message to render real-time pipeline performance.
              </div>
            );
          }

          return (
            <div className="space-y-5 text-xs text-gray-300">
              {/* Latency and Tier */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
                  <span className="text-[9px] text-gray-500 block uppercase font-bold tracking-wider mb-0.5">Total Latency</span>
                  <span className="text-base font-bold text-emerald-400 font-mono">{telemetry.latencyMs} ms</span>
                </div>
                <div className="bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
                  <span className="text-[9px] text-gray-500 block uppercase font-bold tracking-wider mb-0.5">Cache Status</span>
                  <span className="text-xs font-bold flex items-center space-x-1 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${telemetry.cacheHit ? "bg-emerald-500" : "bg-rose-500"}`}></span>
                    <span className="text-gray-300">{telemetry.cacheHit ? `HIT (${telemetry.cacheLevel})` : "MISS"}</span>
                  </span>
                </div>
              </div>

              {/* Cache Details */}
              <div className="space-y-2 bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
                <h4 className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center">
                  <Database className="w-3.5 h-3.5 mr-1 text-purple-400" /> Cache Analytics
                </h4>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div>
                    <span className="text-gray-500">Hit Rate Similarity:</span>{" "}
                    <span className="font-mono text-purple-400 font-bold">
                      {telemetry.similarity !== null ? telemetry.similarity.toFixed(4) : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Cache Layer:</span>{" "}
                    <span className="font-bold uppercase text-gray-300">{telemetry.cacheLevel || "None"}</span>
                  </div>
                </div>
              </div>

              {/* Model details */}
              <div className="space-y-2 bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
                <h4 className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center">
                  <Cpu className="w-3.5 h-3.5 mr-1 text-indigo-400" /> Runtime Allocations
                </h4>
                <div className="space-y-1.5 text-[11px] pt-1">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Model:</span>
                    <span className="font-mono font-semibold text-gray-300">{telemetry.model}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Tier:</span>
                    <span className="font-bold text-purple-400">{telemetry.tier}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Memory Delta:</span>
                    <span className="font-mono text-gray-300">{telemetry.memoryDeltaMb > 0 ? `+${telemetry.memoryDeltaMb} MB` : "0.0 MB"}</span>
                  </div>
                </div>
              </div>

              {/* Tokens breakdown */}
              <div className="space-y-2 bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
                <h4 className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1 text-blue-400" /> Tokens Telemetry
                </h4>
                <div className="grid grid-cols-3 gap-2 text-[10px] text-center pt-1">
                  <div className="border-r border-[#1E2335]">
                    <span className="text-gray-500 block">Input</span>
                    <span className="font-mono font-bold text-gray-300">{telemetry.inputTokens}</span>
                  </div>
                  <div className="border-r border-[#1E2335]">
                    <span className="text-gray-500 block">Output</span>
                    <span className="font-mono font-bold text-gray-300">{telemetry.outputTokens}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Total</span>
                    <span className="font-mono font-bold text-gray-300">{telemetry.inputTokens + telemetry.outputTokens}</span>
                  </div>
                </div>
              </div>

              {/* Pipeline details if Cache Miss */}
              {!telemetry.cacheHit && (
                <div className="space-y-2 bg-[#0B0D17] border border-[#1E2335] p-3 rounded">
                  <h4 className="text-[9px] font-bold text-rose-400 uppercase tracking-widest">Pipeline Breakdown</h4>
                  <div className="space-y-1 font-mono text-[10px]">
                    <div className="flex justify-between">
                      <span>Router Decision:</span>
                      <span>{telemetry.routerDecisionTimeMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Embedding Gen:</span>
                      <span>{telemetry.embeddingTimeMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Vector Search:</span>
                      <span>{telemetry.vectorSearchTimeMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SQLite Lookup:</span>
                      <span>{telemetry.sqliteLookupTimeMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Queue Latency:</span>
                      <span>{telemetry.queueTimeMs} ms</span>
                    </div>
                    <div className="flex justify-between border-t border-[#1E2335] pt-1 text-emerald-400 font-bold">
                      <span>Generation Time:</span>
                      <span>{telemetry.generationTimeMs} ms</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
export default Chatbot;
