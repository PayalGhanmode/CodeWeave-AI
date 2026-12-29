"""Takes the text out of uploaded documents. The files themselves are not kept."""

import io
import zipfile
from pathlib import PurePosixPath
from xml.etree import ElementTree

from pypdf import PdfReader
from pypdf.errors import PyPdfError
from rest_framework.exceptions import ValidationError

from ai_engine.rag.redaction import redact

MAX_FILES = 5
MAX_FILE_BYTES = 5 * 1024 * 1024
MAX_PDF_PAGES = 100
MAX_XML_BYTES = 20 * 1024 * 1024
MAX_TEXT_LENGTH = 100_000
WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class _Unreadable(Exception):
    """The message is shown to people."""


def read(uploads: list) -> list[dict]:
    if len(uploads) > MAX_FILES:
        raise ValidationError({"files": [f"Add at most {MAX_FILES} files."]})
    result = []
    for upload in uploads:
        name = upload.name[:200]
        try:
            if upload.size > MAX_FILE_BYTES:
                raise _Unreadable("is larger than 5 MB")
            text = _text(name, upload.read()).replace("\0", "").strip()
            if not text:
                raise _Unreadable("has no text. Scanned pages cannot be read yet")
        except _Unreadable as error:
            raise ValidationError({"files": [f"{name} {error}."]}) from error
        result.append({"name": name, "text": redact(text)})
    if sum(len(item["text"]) for item in result) > MAX_TEXT_LENGTH:
        raise ValidationError(
            {"files": ["This is too much text for one plan. Split the project into parts."]}
        )
    return result


def _text(name: str, data: bytes) -> str:
    suffix = PurePosixPath(name).suffix.lower()
    if suffix in {".txt", ".md"}:
        try:
            return data.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise _Unreadable("is not saved as UTF-8 text") from error
    if suffix == ".pdf":
        return _pdf_text(data)
    if suffix == ".docx":
        return _word_text(data)
    raise _Unreadable("is not a PDF, Word (.docx), text or Markdown file")


def _pdf_text(data: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise _Unreadable("is protected with a password")
        if len(reader.pages) > MAX_PDF_PAGES:
            raise _Unreadable(f"has more than {MAX_PDF_PAGES} pages")
        return "\n\n".join(page.extract_text() for page in reader.pages)
    except _Unreadable:
        raise
    # Broken files fail in many ways inside the library.
    except (PyPdfError, ValueError, KeyError, TypeError, AttributeError, RecursionError) as error:
        raise _Unreadable("could not be read as a PDF") from error


def _word_text(data: bytes) -> str:
    try:
        with (
            zipfile.ZipFile(io.BytesIO(data)) as archive,
            archive.open("word/document.xml") as source,
        ):
            xml = source.read(MAX_XML_BYTES + 1)
        # Word never writes a DOCTYPE. It could make a small file unpack into a huge one.
        if len(xml) > MAX_XML_BYTES or b"<!DOCTYPE" in xml or b"<!ENTITY" in xml:
            raise _Unreadable("could not be read safely")
        root = ElementTree.fromstring(xml)  # noqa: S314
    except (zipfile.BadZipFile, KeyError, ElementTree.ParseError, RuntimeError) as error:
        raise _Unreadable("could not be read as a Word file") from error
    lines = []
    for paragraph in root.iter(f"{WORD}p"):
        parts = {f"{WORD}tab": "\t", f"{WORD}br": "\n"}
        lines.append(
            "".join(
                (node.text or "") if node.tag == f"{WORD}t" else parts.get(node.tag, "")
                for node in paragraph.iter()
            )
        )
    return "\n".join(lines)
