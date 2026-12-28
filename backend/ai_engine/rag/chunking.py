"""Splits a file into pieces that make sense alone: functions, classes and sections."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from functools import cache

import tree_sitter_javascript
import tree_sitter_python
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser

MAX_LINES = 80
MAX_SYMBOL_LENGTH = 200

_GRAMMARS = {
    "python": tree_sitter_python.language,
    "javascript": tree_sitter_javascript.language,
    "typescript": tree_sitter_typescript.language_typescript,
    "tsx": tree_sitter_typescript.language_tsx,
}
_CLASSES = {"class_definition", "class_declaration", "abstract_class_declaration"}
_NAMED = _CLASSES | {
    "function_definition",
    "function_declaration",
    "generator_function_declaration",
    "method_definition",
    "interface_declaration",
    "type_alias_declaration",
    "enum_declaration",
}
_FUNCTION_VALUES = {"arrow_function", "function_expression", "call_expression"}
_HEADING = re.compile(r"^#{1,6}\s+(.+?)\s*#*$")


@dataclass(frozen=True)
class Chunk:
    start_line: int
    end_line: int
    symbol: str
    content: str


@dataclass(frozen=True)
class _Section:
    """Lines are counted from zero and the end is included."""

    start: int
    end: int
    symbol: str = ""


def split(text: str, language: str) -> list[Chunk]:
    lines = text.split("\n")
    if language in _GRAMMARS:
        sections = _code_sections(text, language)
    elif language == "markdown":
        sections = _markdown_sections(lines)
    else:
        sections = []
    chunks = []
    for section in _fill_gaps(sections, len(lines)):
        for first in range(section.start, section.end + 1, MAX_LINES):
            start, end = first, min(first + MAX_LINES - 1, section.end)
            while start < end and not lines[start].strip():
                start += 1
            while end > start and not lines[end].strip():
                end -= 1
            content = "\n".join(lines[start : end + 1])
            if content.strip():
                symbol = section.symbol[:MAX_SYMBOL_LENGTH]
                chunks.append(Chunk(start + 1, end + 1, symbol, content))
    return chunks


def _fill_gaps(sections: list[_Section], line_count: int) -> Iterator[_Section]:
    """Lines outside every section, such as imports, become sections without a name."""
    cursor = 0
    for section in sections:
        start = max(section.start, cursor)
        if section.end < start:
            continue
        if start > cursor:
            yield _Section(cursor, start - 1)
        yield _Section(start, section.end, section.symbol)
        cursor = section.end + 1
    if cursor < line_count:
        yield _Section(cursor, line_count - 1)


@cache
def _grammar(language: str) -> Language:
    return Language(_GRAMMARS[language]())


def _code_sections(text: str, language: str) -> list[_Section]:
    tree = Parser(_grammar(language)).parse(text.encode())
    return list(_sections_in(tree.root_node, ""))


def _sections_in(parent: Node, prefix: str) -> Iterator[_Section]:
    comment_start, comment_end = 0, -2
    for node in parent.named_children:
        first, last = node.start_point[0], node.end_point[0]
        if node.type == "comment":
            if first > comment_end + 1:
                comment_start = first
            comment_end = last
            continue
        inner = _unwrap(node)
        name = _name_of(inner)
        if not name:
            continue
        # A comment directly above a definition describes it.
        start = comment_start if first == comment_end + 1 else first
        symbol = f"{prefix}{name}"
        body = inner.child_by_field_name("body")
        if inner.type in _CLASSES and body and last - start >= MAX_LINES:
            members = list(_sections_in(body, f"{symbol}."))
            yield _Section(start, members[0].start - 1 if members else last, symbol)
            yield from members
        else:
            yield _Section(start, last, symbol)


def _unwrap(node: Node) -> Node:
    """Looks inside decorators and exports for the definition itself."""
    if node.type == "decorated_definition":
        return node.child_by_field_name("definition") or node
    if node.type == "export_statement":
        return node.child_by_field_name("declaration") or node
    return node


def _name_of(node: Node) -> str:
    if node.type in _NAMED:
        return _text(node.child_by_field_name("name"))
    if node.type in {"lexical_declaration", "variable_declaration"}:
        for item in node.named_children:
            value = item.child_by_field_name("value")
            if value and value.type in _FUNCTION_VALUES:
                return _text(item.child_by_field_name("name"))
    return ""


def _text(node: Node | None) -> str:
    return node.text.decode(errors="replace") if node and node.text else ""


def _markdown_sections(lines: list[str]) -> list[_Section]:
    starts = []
    fence = ""
    for number, line in enumerate(lines):
        marker = line.lstrip()[:3]
        if marker in {"```", "~~~"} and fence in {"", marker}:
            fence = "" if fence else marker
        elif not fence and (heading := _HEADING.match(line)):
            starts.append((number, heading[1]))
    ends = [number - 1 for number, _ in starts[1:]] + [len(lines) - 1]
    return [_Section(start, end, title) for (start, title), end in zip(starts, ends, strict=False)]
