import sqlite3
import os
from datetime import datetime


class SQLiteStore:
    def __init__(self, db_path="cache/cache.db"):
        self.db_path = db_path

        os.makedirs(os.path.dirname(db_path), exist_ok=True)

        self.conn = sqlite3.connect(db_path, check_same_thread=False)
        self.cursor = self.conn.cursor()

        self._create_table()

    def _create_table(self):
        self.cursor.execute("""
        CREATE TABLE IF NOT EXISTS cache (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            prompt TEXT NOT NULL,
            answer TEXT NOT NULL,
            model TEXT NOT NULL,
            created_at TEXT NOT NULL,
            hits INTEGER DEFAULT 0,
            vector_index INTEGER UNIQUE NOT NULL
        )
        """)

        self.conn.commit()

    def insert(self, vector_index, prompt, answer, model):
        self.cursor.execute("""
            INSERT INTO cache(
                vector_index,
                prompt,
                answer,
                model,
                created_at,
                hits
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            vector_index,
            prompt,
            answer,
            model,
            datetime.utcnow().isoformat(),
            0
        ))

        self.conn.commit()

        return self.cursor.lastrowid

    def get_by_vector_index(self, vector_index):
        self.cursor.execute("""
            SELECT
                id,
                vector_index,
                prompt,
                answer,
                model,
                created_at,
                hits
            FROM cache
            WHERE vector_index = ?
        """, (vector_index,))

        row = self.cursor.fetchone()

        if row is None:
            return None

        return {
            "id": row[0],
            "vector_index": row[1],
            "prompt": row[2],
            "answer": row[3],
            "model": row[4],
            "created_at": row[5],
            "hits": row[6]
        }

    def increment_hits(self, row_id):
        self.cursor.execute("""
            UPDATE cache
            SET hits = hits + 1
            WHERE id = ?
        """, (row_id,))

        self.conn.commit()

    def count(self):
        self.cursor.execute("SELECT COUNT(*) FROM cache")
        return self.cursor.fetchone()[0]

    def clear(self):
        self.cursor.execute("DELETE FROM cache")
        self.conn.commit()

    def close(self):
        self.conn.close()