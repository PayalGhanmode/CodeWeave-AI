"""Checks a proposed change and works out the new content of each file."""

import ast
from dataclasses import dataclass
from pathlib import PurePosixPath

from ai_engine.agents.contracts import ChangeSet
from ai_engine.rag import files
from ai_engine.rag.redaction import redact

MAX_CHANGED_FILES = 10


class ChangeRejected(Exception):
    """The message goes back to the Developer agent."""


@dataclass(frozen=True)
class FileChange:
    path: str
    before: str
    after: str


def apply(change: ChangeSet, shown: dict[str, str], existing: set[str]) -> list[FileChange]:
    """`shown` holds the files the agent has read. Only those may be edited."""
    result: dict[str, str] = {}
    for edit in change.edits:
        if edit.path not in shown:
            raise ChangeRejected(f"{edit.path} was not shown to you, so it cannot be edited.")
        current = result.get(edit.path, shown[edit.path])
        count = current.count(edit.find)
        if count != 1:
            raise ChangeRejected(
                f"In {edit.path} the text to find occurs {count} times instead of once: "
                f"{edit.find[:300]}"
            )
        result[edit.path] = current.replace(edit.find, edit.replace)
    for new in change.new_files:
        if new.path in existing or new.path in result:
            raise ChangeRejected(f"{new.path} already exists. Edit it instead.")
        _check_new_path(new.path)
        result[new.path] = new.content

    changes = [
        FileChange(path, shown.get(path, ""), after)
        for path, after in result.items()
        if path not in shown or after != shown[path]
    ]
    if not changes:
        raise ChangeRejected("Nothing was changed.")
    for item in changes:
        _check_content(item)
    return changes


def compare(original: dict[str, str], current: dict[str, str]) -> list[FileChange]:
    """The whole change so far, over all rounds."""
    changes = [
        FileChange(path, original.get(path, ""), text)
        for path, text in current.items()
        if path not in original or text != original[path]
    ]
    if not changes:
        raise ChangeRejected("Nothing was changed.")
    if len(changes) > MAX_CHANGED_FILES:
        raise ChangeRejected(f"Change at most {MAX_CHANGED_FILES} files in one task.")
    return changes


def _check_new_path(path: str) -> None:
    parts = path.split("/")
    is_odd = not path or path != path.strip() or "\\" in path or {"", ".", ".."} & set(parts)
    if is_odd or parts[0] == ".git" or path.startswith(".github/workflows/"):
        raise ChangeRejected(f"{path!r} is not an allowed place for a new file.")
    if files.skip_reason(path, 0):
        raise ChangeRejected(f"{path} is a kind of file that agents may not create.")


def _check_content(change: FileChange) -> None:
    if len(change.after.encode()) > files.MAX_FILE_BYTES or "\0" in change.after:
        raise ChangeRejected(f"{change.path} is too large or is not text.")
    if redact(change.after) != change.after:
        raise ChangeRejected(
            f"{change.path} contains something that looks like a secret. "
            "Read secrets from environment variables. In tests, build sample passwords and keys "
            "from short pieces, such as 'x' * 12."
        )
    if PurePosixPath(change.path).suffix == ".py":
        try:
            ast.parse(change.after)
        except (SyntaxError, ValueError, RecursionError) as error:
            raise ChangeRejected(f"{change.path} is not valid Python: {error}") from error
