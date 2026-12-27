import math
import re
import sqlite3
import time
import uuid
from collections import Counter
from pathlib import Path
from typing import Dict, List, Any

DB_PATH = Path(__file__).resolve().parent / "cache" / "rag.db"

STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "what", "when",
    "where", "how", "does", "are", "was", "were", "can", "you", "your",
    "about", "into", "have", "has", "will", "would", "could", "should",
    "is", "in", "on", "of", "to", "a", "an", "be", "by", "as", "at", "or",
}


def tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9][a-z0-9_-]*", text.lower())
    return [t for t in tokens if len(t) > 1 and t not in STOP_WORDS]


def chunk_text(text: str, size: int = 800, overlap: int = 150) -> List[str]:
    text = text.strip()
    if not text:
        return []
    chunks: List[str] = []
    start = 0
    n = len(text)
    while start < n:
        end = min(start + size, n)
        if end < n:
            last_space = text.rfind(" ", start + size // 2, end)
            if last_space > start:
                end = last_space
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= n:
            break
        start = max(end - overlap, start + 1)
    return chunks


class RagStore:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS rag_documents (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    content TEXT NOT NULL,
                    chunk_count INTEGER NOT NULL,
                    char_count INTEGER NOT NULL,
                    created_at REAL NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS rag_chunks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    doc_id TEXT NOT NULL,
                    doc_name TEXT NOT NULL,
                    chunk_index INTEGER NOT NULL,
                    text TEXT NOT NULL,
                    FOREIGN KEY (doc_id) REFERENCES rag_documents(id) ON DELETE CASCADE
                )
                """
            )
            conn.execute("PRAGMA foreign_keys = ON")

    def add_document(self, name: str, content: str, chunk_size: int = 800, overlap: int = 150) -> Dict[str, Any]:
        doc_id = f"doc-{uuid.uuid4().hex[:8]}"
        chunks = chunk_text(content, size=chunk_size, overlap=overlap)
        now = time.time()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO rag_documents (id, name, content, chunk_count, char_count, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (doc_id, name.strip(), content, len(chunks), len(content), now),
            )
            conn.executemany(
                """
                INSERT INTO rag_chunks (doc_id, doc_name, chunk_index, text)
                VALUES (?, ?, ?, ?)
                """,
                [(doc_id, name.strip(), idx, ch) for idx, ch in enumerate(chunks)],
            )
        return {
            "id": doc_id,
            "name": name.strip(),
            "chunkCount": len(chunks),
            "charCount": len(content),
            "createdAt": now,
        }

    def list_documents(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, name, content, chunk_count, char_count, created_at FROM rag_documents ORDER BY created_at DESC"
            ).fetchall()
        return [
            {
                "id": r["id"],
                "name": r["name"],
                "preview": r["content"][:220],
                "chunkCount": r["chunk_count"],
                "charCount": r["char_count"],
                "createdAt": r["created_at"],
            }
            for r in rows
        ]

    def delete_document(self, doc_id: str) -> bool:
        with self._connect() as conn:
            conn.execute("DELETE FROM rag_chunks WHERE doc_id = ?", (doc_id,))
            cur = conn.execute("DELETE FROM rag_documents WHERE id = ?", (doc_id,))
            return cur.rowcount > 0

    def search(self, query: str, top_k: int = 4) -> List[Dict[str, Any]]:
        q_tokens = tokenize(query)
        if not q_tokens:
            return []

        with self._connect() as conn:
            rows = conn.execute(
                "SELECT doc_id, doc_name, chunk_index, text FROM rag_chunks"
            ).fetchall()

        if not rows:
            return []

        # BM25 ranking across all stored chunks
        docs_tokens = [tokenize(r["text"]) for r in rows]
        n_docs = len(docs_tokens)
        avgdl = sum(len(t) for t in docs_tokens) / max(1, n_docs)

        df: Counter = Counter()
        for tks in docs_tokens:
            for t in set(tks):
                df[t] += 1

        k1 = 1.5
        b = 0.75
        q_lower = query.lower().strip()
        scored: List[Dict[str, Any]] = []

        for row, tks in zip(rows, docs_tokens):
            if not tks:
                continue
            tf = Counter(tks)
            dl = len(tks)
            score = 0.0
            for qt in q_tokens:
                if qt not in tf:
                    continue
                freq = tf[qt]
                idf = math.log(1.0 + (n_docs - df[qt] + 0.5) / (df[qt] + 0.5))
                denom = freq + k1 * (1.0 - b + b * dl / max(1e-6, avgdl))
                score += idf * (freq * (k1 + 1.0)) / denom

            # Small boost for exact multi-word substring matches (e.g. "beacon b7")
            if len(q_tokens) >= 2 and q_lower in row["text"].lower():
                score += 2.0

            if score > 0:
                scored.append({
                    "docId": row["doc_id"],
                    "docName": row["doc_name"],
                    "chunkIndex": row["chunk_index"],
                    "text": row["text"],
                    "score": round(score, 4),
                })

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[: max(1, min(top_k, 10))]
