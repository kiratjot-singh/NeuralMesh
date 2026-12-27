from functools import lru_cache

from sentence_transformers import SentenceTransformer


@lru_cache(maxsize=1)
def _load_model():
    """Load the model once, from disk if it has already been downloaded."""
    print("Loading embedding model...")
    try:
        model = SentenceTransformer("all-MiniLM-L6-v2", local_files_only=True)
    except OSError:
        model = SentenceTransformer("all-MiniLM-L6-v2")  # first run: download
    print("Embedding model loaded.")
    return model


class EmbeddingGenerator:
    def __init__(self):
        self.model = _load_model()

    def generate(self, text: str):
        """
        Generate a normalized embedding for the input text.
        """
        return self.model.encode(
            text,
            normalize_embeddings=True
        )
