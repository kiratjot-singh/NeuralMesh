import re
import sys
from pathlib import Path

# Add project root to sys.path to allow importing from ml_router
project_root = str(Path(__file__).resolve().parents[2])
if project_root not in sys.path:
    sys.path.append(project_root)

try:
    from ml_router.cache.embeddings import EmbeddingGenerator
except ImportError:
    from sentence_transformers import SentenceTransformer
    class EmbeddingGenerator:
        def __init__(self):
            self.model = SentenceTransformer("all-MiniLM-L6-v2")
        def generate(self, text: str):
            return self.model.encode(text, normalize_embeddings=True)

# List of keywords to search for in prompt texts (case-insensitive)
KEYWORDS = {
    # C++ Keywords
    "kw_cpp_include": "#include",
    "kw_cpp_std": "std::",
    "kw_cpp_vector": "vector",
    "kw_cpp_cout": "cout",
    "kw_cpp_template": "template",
    "kw_cpp_struct": "struct",
    "kw_cpp_class": "class",
    "kw_cpp_public": "public:",
    
    # Python Keywords
    "kw_py_def": "def ",
    "kw_py_import": "import ",
    "kw_py_self": "self",
    "kw_py_init": "__init__",
    "kw_py_elif": "elif",
    "kw_py_lambda": "lambda",
    "kw_py_print": "print(",
    
    # JavaScript Keywords
    "kw_js_const": "const ",
    "kw_js_let": "let ",
    "kw_js_function": "function ",
    "kw_js_console": "console.log",
    "kw_js_require": "require(",
    "kw_js_async": "async ",
    "kw_js_await": "await ",
    
    # SQL Keywords
    "kw_sql_select": "select",
    "kw_sql_insert": "insert",
    "kw_sql_update": "update",
    "kw_sql_delete": "delete",
    "kw_sql_from": "from",
    "kw_sql_where": "where",
    "kw_sql_join": "join",
    "kw_sql_create": "create table",
    "kw_sql_pk": "primary key",
    
    # Docker Keywords
    "kw_docker_file": "dockerfile",
    "kw_docker_compose": "docker-compose",
    "kw_docker_run": "run",
    "kw_docker_expose": "expose",
    "kw_docker_volume": "volume",
    "kw_docker_copy": "copy",
    
    # Linux Keywords
    "kw_linux_sudo": "sudo",
    "kw_linux_apt": "apt-get",
    "kw_linux_systemctl": "systemctl",
    "kw_linux_chmod": "chmod",
    "kw_linux_mkdir": "mkdir",
    "kw_linux_grep": "grep",
    
    # API Keywords
    "kw_api_endpoint": "endpoint",
    "kw_api_json": "json",
    "kw_api_post": "post",
    "kw_api_get": "get",
    "kw_api_headers": "headers",
    "kw_api_request": "request",
    "kw_api_response": "response",
    "kw_api_status": "status code",
    "kw_api_http": "http",
    
    # AI/ML Keywords
    "kw_ai_ml": "machine learning",
    "kw_ai_dl": "deep learning",
    "kw_ai_nn": "neural network",
    "kw_ai_supervised": "supervised",
    "kw_ai_unsupervised": "unsupervised",
    "kw_ai_dataset": "dataset",
    "kw_ai_transformer": "transformer",
    "kw_ai_bert": "bert",
    "kw_ai_gpt": "gpt",
    "kw_ai_attention": "attention",
    "kw_ai_embedding": "embedding",
    "kw_ai_similarity": "similarity",
    "kw_ai_vector": "vector",
    "kw_ai_loss": "loss function",
    "kw_ai_epoch": "epoch",
    
    # System Design Keywords
    "kw_sd_redis": "redis",
    "kw_sd_kafka": "kafka",
    "kw_sd_microservice": "microservice",
    "kw_sd_cache": "cache",
    "kw_sd_database": "database",
    "kw_sd_lb": "load balancer",
    "kw_sd_consistency": "consistency",
    "kw_sd_partition": "partition",
    
    # Math Keywords
    "kw_math_integral": "integral",
    "kw_math_matrix": "matrix",
    "kw_math_equation": "equation",
    "kw_math_probability": "probability",
    "kw_math_derivative": "derivative"
}

class FeatureExtractor:
    def __init__(self, embedder=None):
        if embedder is None:
            self.embedder = EmbeddingGenerator()
        else:
            self.embedder = embedder

    def extract(self, prompt: str, precomputed_embedding=None) -> dict:
        """
        Extracts structural, keyword, and embedding features from a prompt string.
        Reuses precomputed_embedding if provided to eliminate duplicate MiniLM runs.
        """
        features = {}
        
        prompt_lower = prompt.lower()
        words = prompt.split()
        word_count = len(words)
        char_count = len(prompt)
        
        # 1. Structural Features (15)
        features["prompt_length"] = char_count
        features["word_count"] = word_count
        
        # Sentence count using regex split
        sentences = re.split(r'[.!?]+', prompt)
        features["sentence_count"] = len([s for s in sentences if s.strip()])
        
        features["avg_word_length"] = sum(len(w) for w in words) / word_count if word_count > 0 else 0
        features["newline_count"] = prompt.count('\n')
        features["question_marks"] = prompt.count('?')
        
        features["uppercase_ratio"] = sum(1 for c in prompt if c.isupper()) / char_count if char_count > 0 else 0
        
        digit_count = sum(1 for c in prompt if c.isdigit())
        features["digit_count"] = digit_count
        features["digit_ratio"] = digit_count / char_count if char_count > 0 else 0
        
        # Special characters (punctuation/symbols excluding whitespace and alphanumeric)
        special_char_count = sum(1 for c in prompt if not c.isalnum() and not c.isspace())
        features["special_char_count"] = special_char_count
        features["special_char_ratio"] = special_char_count / char_count if char_count > 0 else 0
        
        whitespace_count = sum(1 for c in prompt if c.isspace())
        features["whitespace_count"] = whitespace_count
        features["whitespace_ratio"] = whitespace_count / char_count if char_count > 0 else 0
        
        features["lines_count"] = features["newline_count"] + 1
        
        # Checking indentation
        has_indent = 1 if any(line.startswith((' ', '\t')) for line in prompt.split('\n') if line.strip()) else 0
        features["is_indented"] = has_indent
        
        # 2. Contains Code Flag
        features["contains_code"] = 1 if '`' in prompt else 0
        
        # 3. Keyword Count Features (70)
        for feat_name, kw in KEYWORDS.items():
            features[feat_name] = prompt_lower.count(kw.lower())
            
        # 4. Semantic Embedding Features (384)
        if precomputed_embedding is not None:
            embedding = precomputed_embedding
        else:
            embedding = self.embedder.generate(prompt)
            
        for i, val in enumerate(embedding):
            features[f"emb_{i}"] = float(val)
            
        return features

    def get_feature_names(self) -> list:
        """
        Returns list of feature names in deterministic order.
        """
        names = [
            "prompt_length", "word_count", "sentence_count", "avg_word_length",
            "newline_count", "question_marks", "uppercase_ratio", "digit_count",
            "digit_ratio", "special_char_count", "special_char_ratio",
            "whitespace_count", "whitespace_ratio", "lines_count", "is_indented",
            "contains_code"
        ]
        # Keywords
        names.extend(sorted(KEYWORDS.keys()))
        # Embeddings
        names.extend([f"emb_{i}" for i in range(384)])
        return names
