import React, { useState, useRef } from "react";
import { Upload, Plus, Trash2, FileText, MessageSquare } from "lucide-react";
import type { InferenceRequest } from "../types";

export interface SimpleRagDoc {
  id: string;
  name: string;
  preview: string;
  chunkCount: number;
  charCount: number;
}

interface HomeProps {
  requests: InferenceRequest[];
  ragDocs: SimpleRagDoc[];
  onAddRagDoc: (name: string, content: string) => Promise<void>;
  onRemoveRagDoc: (id: string) => Promise<void>;
  onAsk: () => void;
}

export const Home: React.FC<HomeProps> = ({
  requests,
  ragDocs,
  onAddRagDoc,
  onRemoveRagDoc,
  onAsk
}) => {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        const content = await file.text();
        if (content.trim()) {
          await onAddRagDoc(file.name, content.trim());
        }
      }
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleAddText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      const name = title.trim() || `Note ${ragDocs.length + 1}`;
      await onAddRagDoc(name, text.trim());
      setTitle("");
      setText("");
    } finally {
      setBusy(false);
    }
  };

  const totalChunks = ragDocs.reduce((sum, d) => sum + (d.chunkCount || 0), 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Knowledge Base (RAG)</h1>
          <p className="text-sm text-gray-400 mt-1">
            Upload files or paste text to index in SQLite + BM25 on the backend. Chat searches all chunks automatically.
          </p>
        </div>
        <button
          onClick={onAsk}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Open Chat</span>
        </button>
      </div>

      {/* Upload & Paste Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#121520] border border-[#1E2335] rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">Upload Files</h2>
            <p className="text-xs text-gray-400">Supports .txt, .md, .json, .csv files.</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.json,.csv"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-8 rounded-lg border-2 border-dashed border-[#2A304A] hover:border-purple-500/60 disabled:opacity-50 bg-[#0B0D17] flex flex-col items-center justify-center gap-2 text-gray-300 transition-colors"
          >
            <Upload className="w-6 h-6 text-purple-400" />
            <span className="text-sm font-medium">{busy ? "Indexing..." : "Click to choose files"}</span>
          </button>
        </div>

        <form
          onSubmit={handleAddText}
          className="bg-[#121520] border border-[#1E2335] rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-white">Paste Text</h2>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional)"
            className="w-full px-3 py-2 rounded-lg bg-[#0B0D17] border border-[#1E2335] text-xs text-gray-200 focus:border-purple-500 focus:outline-none"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Paste facts, notes, or documentation here..."
            className="w-full px-3 py-2 rounded-lg bg-[#0B0D17] border border-[#1E2335] text-xs text-gray-200 focus:border-purple-500 focus:outline-none resize-none"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{busy ? "Indexing..." : "Index on Backend"}</span>
          </button>
        </form>
      </div>

      {/* Added Sources List */}
      <div className="bg-[#121520] border border-[#1E2335] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            Indexed Sources ({ragDocs.length})
          </h2>
          <span className="text-xs text-gray-400">
            {totalChunks} chunks • Questions answered: {requests.length}
          </span>
        </div>

        {ragDocs.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">
            No files or text indexed yet. Upload a file or paste text above to ground your chat answers.
          </p>
        ) : (
          <div className="space-y-2">
            {ragDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-start justify-between gap-4 p-3 rounded-lg bg-[#0B0D17] border border-[#1E2335]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white">
                    <FileText className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span className="truncate">{doc.name}</span>
                    <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                      {doc.chunkCount} chunks
                    </span>
                    <span className="text-[10px] text-gray-500 shrink-0">
                      {doc.charCount} chars
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 line-clamp-2">{doc.preview}</p>
                </div>
                <button
                  onClick={() => onRemoveRagDoc(doc.id)}
                  className="p-1.5 text-gray-500 hover:text-red-400 transition-colors shrink-0"
                  title="Remove source"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
