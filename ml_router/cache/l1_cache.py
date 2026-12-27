from collections import OrderedDict
from datetime import datetime
from typing import Dict, Any, Optional


class L1Cache:
    """
    An in-memory exact-match cache with LRU eviction policy.
    """
    def __init__(self, max_size: int = 1000):
        self.max_size = max_size
        self.cache: OrderedDict[str, Dict[str, Any]] = OrderedDict()
        self.hits = 0
        self.misses = 0

    def get(self, prompt: str) -> Optional[Dict[str, Any]]:
        """
        Look up a prompt in the cache. Returns the cached value if found,
        updating the LRU position.
        """
        if prompt in self.cache:
            self.hits += 1
            self.cache.move_to_end(prompt)
            return self.cache[prompt]
        
        self.misses += 1
        return None

    def put(self, prompt: str, response: Dict[str, Any]) -> None:
        """
        Store a prompt and its response in the cache.
        Evicts the least recently used item if capacity is exceeded.
        """
        if prompt in self.cache:
            self.cache.move_to_end(prompt)
        
        self.cache[prompt] = {
            "answer": response.get("answer"),
            "model": response.get("model"),
            "tier": response.get("tier"),
            "created_at": response.get("created_at") or datetime.utcnow().isoformat()
        }

        if len(self.cache) > self.max_size:
            self.cache.popitem(last=False)

    def clear(self) -> None:
        """
        Clear all cache entries and reset stats.
        """
        self.cache.clear()
        self.hits = 0
        self.misses = 0

    def stats(self) -> Dict[str, Any]:
        """
        Return cache performance statistics.
        """
        total = self.hits + self.misses
        hit_rate = self.hits / total if total > 0 else 0.0
        return {
            "size": len(self.cache),
            "hits": self.hits,
            "misses": self.misses,
            "hitRate": hit_rate
        }
