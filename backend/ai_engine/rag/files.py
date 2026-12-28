"""Decides which files of a repository are worth reading, and which must never be read."""

from fnmatch import fnmatch
from pathlib import PurePosixPath

MAX_FILE_BYTES = 400 * 1024
MAX_LINE_LENGTH = 5000

LANGUAGES = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".mjs": "javascript",
    ".cjs": "javascript",
    ".ts": "typescript",
    ".mts": "typescript",
    ".tsx": "tsx",
    ".md": "markdown",
    ".html": "html",
    ".css": "css",
    ".scss": "css",
    ".json": "json",
    ".yml": "yaml",
    ".yaml": "yaml",
    ".toml": "toml",
    ".sql": "sql",
    ".sh": "shell",
    ".go": "go",
    ".java": "java",
    ".kt": "kotlin",
    ".rb": "ruby",
    ".php": "php",
    ".rs": "rust",
    ".c": "c",
    ".h": "c",
    ".cpp": "cpp",
    ".cs": "csharp",
    ".swift": "swift",
    ".vue": "vue",
    ".svelte": "svelte",
}
TEXT_SUFFIXES = {".txt", ".rst", ".cfg", ".ini", ".graphql", ".proto", ".tf"}
TEXT_NAMES = {"Dockerfile", "Makefile", "Procfile", ".env.example", ".env.sample", ".env.template"}
DATA_LANGUAGES = {None, "json", "yaml", "toml"}

GENERATED_FOLDERS = {
    ".git",
    ".next",
    ".venv",
    "__pycache__",
    "bower_components",
    "build",
    "coverage",
    "dist",
    "node_modules",
    "site-packages",
    "vendor",
    "venv",
}
GENERATED_FILES = ["*.lock", "*.min.js", "*.min.css", "package-lock.json", "pnpm-lock.yaml"]
SECRET_FILES = [
    ".env",
    ".env.*",
    "*.env",
    "*.pem",
    "*.key",
    "*.p12",
    "*.pfx",
    "*.kdbx",
    "id_rsa*",
    "id_ed25519*",
    ".npmrc",
    ".pypirc",
    ".netrc",
    "credentials",
    "credentials.*",
    "secrets.*",
    "service-account*.json",
]


def skip_reason(path: str, size: int) -> str:
    """Returns why a file is left out, or an empty string when it can be read."""
    parts = PurePosixPath(path)
    name = parts.name
    suffix = parts.suffix.lower()
    # Code that handles secrets, such as secrets.py, is not a secret itself.
    if (
        name not in TEXT_NAMES
        and LANGUAGES.get(suffix) in DATA_LANGUAGES
        and _matches(name, SECRET_FILES)
    ):
        return "secret"
    if GENERATED_FOLDERS & set(parts.parts[:-1]) or _matches(name, GENERATED_FILES):
        return "generated"
    if name not in TEXT_NAMES and suffix not in {*LANGUAGES, *TEXT_SUFFIXES}:
        return "not_code"
    return "large" if size > MAX_FILE_BYTES else ""


def _matches(name: str, patterns: list[str]) -> bool:
    return any(fnmatch(name.lower(), pattern) for pattern in patterns)


def language_of(path: str) -> str:
    return LANGUAGES.get(PurePosixPath(path).suffix.lower(), "text")


def decode(data: bytes) -> str | None:
    """Returns None for binary and machine-made content."""
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return None
    if "\0" in text or any(len(line) > MAX_LINE_LENGTH for line in text.split("\n")):
        return None
    return text.replace("\r\n", "\n")
