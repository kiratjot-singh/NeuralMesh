from .embeddings import EmbeddingGenerator
from .vector_store import VectorStore
from .guard import safe_to_reuse
from .sqlite_store import SQLiteStore


class CacheManager:
    def __init__(self, similarity_threshold=0.90):
        self.embedder = EmbeddingGenerator()
        self.vector_store = VectorStore()
        self.sqlite_store = SQLiteStore()

        self.threshold = similarity_threshold

    def search(self, prompt: str, embedding=None, model=None):
        """
        Returns cached result if semantic similarity exceeds threshold.
        Reuses embedding vector if provided.
        """

        if self.vector_store.count() == 0:
            return None

        if embedding is None:
            embedding = self.embedder.generate(prompt)

        # Check several close matches: the nearest may belong to another model
        scores, indices = self.vector_store.search(embedding, top_k=20)

        for score, index in zip(scores, indices):
            similarity = float(score)
            if index < 0 or similarity < self.threshold:
                break

            record = self.sqlite_store.get_by_vector_index(int(index))
            if record is None or (model and record["model"] != model):
                continue
            if not safe_to_reuse(prompt, record["prompt"]):
                continue

            self.sqlite_store.increment_hits(record["id"])
            record["similarity"] = similarity
            return record

        return None

    def insert(self, prompt, answer, model):
        embedding = self.embedder.generate(prompt)

        vector_index = self.vector_store.count()

        self.vector_store.add(embedding)
        self.vector_store.save()

        self.sqlite_store.insert(
            vector_index,
            prompt,
            answer,
            model
        )


    def stats(self):
        return {
            "vectors": self.vector_store.count(),
            "records": self.sqlite_store.count(),
            "threshold": self.threshold
        }

    def clear(self):
        self.sqlite_store.clear()
        self.vector_store.clear()