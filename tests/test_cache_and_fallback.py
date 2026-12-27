"""Exact cache and model fallback. Run: python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "inference-service"), str(ROOT / "ml_router" / "cache")]

from openai import APIStatusError  # noqa: E402

import nim_client  # noqa: E402
from l1_cache import L1Cache  # noqa: E402


def api_error(status):
    return APIStatusError("error", response=MagicMock(status_code=status), body=None)


class L1CacheTest(unittest.TestCase):
    def test_evicts_least_recently_used(self):
        cache = L1Cache(max_size=2)
        cache.put("a", {"answer": "1"})
        cache.put("b", {"answer": "2"})
        cache.get("a")
        cache.put("c", {"answer": "3"})
        self.assertIsNone(cache.get("b"))
        self.assertEqual(cache.get("a")["answer"], "1")


class FallbackTest(unittest.TestCase):
    def call(self, *results):
        client = MagicMock()
        client.chat.completions.create.side_effect = results
        env = {"NIM_FALLBACK_MODEL": "backup"}
        with patch.object(nim_client, "_get_client", return_value=client), patch.dict("os.environ", env):
            return nim_client._create("primary", [], False)

    def test_retired_model_uses_fallback(self):
        self.assertEqual(self.call(api_error(410), "ok"), ("ok", "backup"))

    def test_bad_api_key_is_not_hidden(self):
        with self.assertRaises(APIStatusError):
            self.call(api_error(401), "ok")


if __name__ == "__main__":
    unittest.main()
