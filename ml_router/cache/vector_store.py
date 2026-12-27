import faiss
import numpy as np
import os


class VectorStore:
    def __init__(self, dimension=384, index_path="cache/embeddings.faiss"):
        self.dimension = dimension
        self.index_path = index_path

        if os.path.exists(index_path):
            print("Loading existing FAISS index...")
            self.index = faiss.read_index(index_path)
        else:
            print("Creating new FAISS index...")
            self.index = faiss.IndexFlatIP(dimension)

    def add(self, embedding):
        embedding = np.array([embedding], dtype=np.float32)
        self.index.add(embedding)

    def search(self, embedding, top_k=1):
        embedding = np.array([embedding], dtype=np.float32)

        scores, indices = self.index.search(embedding, top_k)

        return scores[0], indices[0]

    def save(self):
        faiss.write_index(self.index, self.index_path)

    def count(self):
        return self.index.ntotal
    
    def clear(self):
        self.index = faiss.IndexFlatIP(self.dimension)
        self.save()