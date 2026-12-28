"""Turns code and questions into comparable words."""

import re

MAX_TERM_LENGTH = 60
MAX_QUERY_TERMS = 24
_WORD = re.compile(r"\w+")
_PART = re.compile(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+|[^\W\da-zA-Z_]+")
# fmt: off
_FILLER = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does", "for", "from", "how",
    "i", "in", "is", "it", "me", "my", "of", "on", "or", "show", "that", "the", "there", "this",
    "to", "use", "used", "we", "what", "when", "where", "which", "who", "why", "with", "work",
    "works", "you",
}
# fmt: on


def terms_in(text: str) -> list[str]:
    """getUserName gives getusername, get, user and name, so each of them can be found."""
    terms = []
    for word in _WORD.findall(text):
        whole = word.lower().strip("_")
        parts = [_singular(part.lower()) for part in _PART.findall(word)]
        candidates = [_singular(whole)] if len(parts) < 2 else [whole, *parts]
        terms += [term for term in candidates if 1 < len(term) <= MAX_TERM_LENGTH]
    return terms


def query_terms(text: str) -> list[str]:
    words = [word for word in _WORD.findall(text) if word.lower() not in _FILLER]
    terms = terms_in(" ".join(words)) or terms_in(text)
    return list(dict.fromkeys(terms))[:MAX_QUERY_TERMS]


def _singular(word: str) -> str:
    is_plural = len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us", "is"))
    return word[:-1] if is_plural else word
