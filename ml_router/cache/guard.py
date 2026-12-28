"""Reject similar-looking prompts that are likely to need different answers.

Embeddings score "14 to 16" and "16 to 14" as nearly identical, so check the words too.
It errs towards a cache miss, which is slower but never wrong.
"""
import re

NEGATIONS = {"not", "no", "never", "without", "cannot", "dont", "doesnt", "isnt", "cant"}
OPPOSITES = [
    ("enable", "disable"), ("increase", "decrease"), ("including", "excluding"),
    ("safe", "unsafe"), ("start", "stop"), ("add", "remove"), ("add", "drop"),
    ("install", "uninstall"), ("encrypt", "decrypt"), ("maximum", "minimum"),
    ("read", "write"), ("ascending", "descending"), ("before", "after"),
]


def _words(text):
    return re.findall(r"[a-z0-9]+", text.lower().replace("'", "").replace("’", ""))


def safe_to_reuse(new_prompt, cached_prompt):
    a, b = _words(new_prompt), _words(cached_prompt)
    if [w for w in a if w.isdigit()] != [w for w in b if w.isdigit()]:
        return False  # different or swapped numbers
    if bool(NEGATIONS & set(a)) != bool(NEGATIONS & set(b)):
        return False
    for x, y in OPPOSITES:
        if (x in a and y in b and x not in b) or (y in a and x in b and y not in b):
            return False
    return not (sorted(a) == sorted(b) and a != b)  # same words, different order
