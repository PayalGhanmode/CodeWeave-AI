"""Replaces likely secrets before text is stored or sent anywhere.

This lowers the risk but cannot find every secret, so it never replaces consent.
"""

import re

MARK = "[REDACTED]"
_PRIVATE_KEY = re.compile(
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?(?:-----END [A-Z ]*PRIVATE KEY-----|\Z)", re.DOTALL
)
_TOKENS = re.compile(
    r"\b(?:AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}"
    r"|AIza[0-9A-Za-z_-]{30,}|sk-[A-Za-z0-9_-]{20,}|sk_live_[A-Za-z0-9]{16,}"
    r"|xox[abprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+)"
)
_ASSIGNED = re.compile(
    r"""(?ix)
    (\b[\w-]*(?:password|passwd|secret|api_?key|access_?key|auth_?token|private_?key)[\w-]*
    ["']?\s*[:=]\s*)
    (["'])[^"'\n]{8,}\2
    """
)
_URL_PASSWORD = re.compile(r"(\b[a-z][a-z0-9+.-]*://[^\s:/@]+:)[^\s@/]+(@)", re.IGNORECASE)


def redact(text: str) -> str:
    """Keeps the number of lines, so that line references stay correct."""
    text = _PRIVATE_KEY.sub(lambda match: MARK + "\n" * match[0].count("\n"), text)
    text = _TOKENS.sub(MARK, text)
    text = _URL_PASSWORD.sub(rf"\1{MARK}\2", text)
    return _ASSIGNED.sub(rf"\1\2{MARK}\2", text)
