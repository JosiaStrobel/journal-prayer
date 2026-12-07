"""Diarium HTML to Markdown and template headings to journal sections."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from html.parser import HTMLParser

#region ---constants---

# Diarium template heading (normalized) -> (section id, keep heading as bold line)
LABELS: dict[str, tuple[str, bool]] = {
    "traum": ("dream", False),
    "träume": ("dream", False),
    "gedanken": ("thoughts", False),
    "gedanken im gebet": ("prayer", True),
    "gedanken beim gebet": ("prayer", True),
    "losung": ("bible", True),
    "bibellesplan": ("bible", True),
    "reflexion der lesung": ("bible", True),
    "gedanken beim bibellesen": ("bible", True),
    "leseplan": ("bible", True),
    "tagesgeschehen": ("evening", True),
    "tagesgeschen": ("evening", True),  # typo in an old Diarium template
    "gott": ("prayer", True),
    "danke gott": ("evening", True),
}
DEFAULT_SECTION = "thoughts"

# Invisible formatting characters (bidi controls, zero width space, BOM); ZWJ stays for emoji.
_INVISIBLE = re.compile("[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]")

#endregion

#region ---html parsing---


@dataclass
class Segment:
    """A run of text with uniform inline formatting."""

    text: str
    bold: bool = False
    underline: bool = False
    href: str | None = None


@dataclass
class Block:
    """A paragraph, a list item (with nesting depth) or an empty paragraph."""

    kind: str  # "p" | "li" | "empty"
    segments: list[Segment] = field(default_factory=list)
    depth: int = 0


class _DiariumHtmlParser(HTMLParser):
    """Collects the small HTML subset Diarium writes into blocks of segments."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[Block] = []
        self._current: Block | None = None
        self._bold = 0
        self._underline = 0
        self._href: str | None = None
        self._list_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "p" and self._list_depth == 0:
            self._open("p")
        elif tag == "li":
            self._open("li", depth=max(self._list_depth - 1, 0))
        elif tag in ("ul", "ol"):
            self._close()
            self._list_depth += 1
        elif tag in ("strong", "b"):
            self._bold += 1
        elif tag == "u":
            self._underline += 1
        elif tag == "a":
            self._href = dict(attrs).get("href")
        elif tag == "br":
            self._add_text("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in ("p", "li"):
            if not (tag == "p" and self._list_depth > 0):
                self._close()
        elif tag in ("ul", "ol"):
            self._close()
            self._list_depth = max(self._list_depth - 1, 0)
        elif tag in ("strong", "b"):
            self._bold = max(self._bold - 1, 0)
        elif tag == "u":
            self._underline = max(self._underline - 1, 0)
        elif tag == "a":
            self._href = None

    def handle_data(self, data: str) -> None:
        self._add_text(_INVISIBLE.sub("", data))

    def close(self) -> None:
        super().close()
        self._close()

    def _open(self, kind: str, depth: int = 0) -> None:
        self._close()
        self._current = Block(kind, depth=depth)

    def _close(self) -> None:
        if self._current is None:
            return
        block = self._current
        self._current = None
        if not any(s.text.strip() for s in block.segments):
            if block.kind == "p":
                self.blocks.append(Block("empty"))
            return
        self.blocks.append(block)

    def _add_text(self, text: str) -> None:
        if self._current is None:
            if not text.strip():
                return
            self._current = Block("li" if self._list_depth else "p")
        self._current.segments.append(
            Segment(text, self._bold > 0, self._underline > 0, self._href)
        )


def parse_html(html: str) -> list[Block]:
    """Split Diarium HTML into blocks; empty paragraphs become "empty" blocks."""
    parser = _DiariumHtmlParser()
    parser.feed(html)
    parser.close()
    return parser.blocks


#endregion

#region ---markdown---

_HEADING_START = re.compile(r"^(\s*)(#{1,6}\s)", re.M)
_HTML_LIKE = re.compile(r"<(?=[A-Za-z/!])")


def _escape(text: str) -> str:
    """Escape text that Markdown or Obsidian would otherwise read as syntax."""
    text = _HTML_LIKE.sub(r"\\<", text)
    return _HEADING_START.sub(r"\1\\\2", text)


def _wrap(text: str, marker: str) -> str:
    """Wrap text in an inline marker, keeping surrounding whitespace outside."""
    stripped = text.strip()
    if not stripped:
        return text
    lead = text[: len(text) - len(text.lstrip())]
    trail = text[len(text.rstrip()) :]
    return f"{lead}{marker}{stripped}{marker}{trail}"


def segments_to_markdown(segments: list[Segment]) -> str:
    """Render inline segments; links win over bold/underline, adjacent runs are merged."""
    merged: list[Segment] = []
    for seg in segments:
        prev = merged[-1] if merged else None
        if prev and (prev.bold, prev.underline, prev.href) == (seg.bold, seg.underline, seg.href):
            prev.text += seg.text
        else:
            merged.append(Segment(seg.text, seg.bold, seg.underline, seg.href))

    out: list[str] = []
    for seg in merged:
        if seg.href:
            label = seg.text.strip()
            out.append(f"<{seg.href}>" if label in ("", seg.href) else f"[{label}]({seg.href})")
            continue
        text = _escape(seg.text)
        if seg.underline:
            text = _wrap(text, "*")
        if seg.bold:
            text = _wrap(text, "**")
        out.append(text)
    return "".join(out).strip()


#endregion

#region ---sections---


def normalize_label(text: str) -> str:
    """Normalize a heading candidate: case, surrounding whitespace, trailing colon."""
    return re.sub(r"\s+", " ", text).strip().rstrip(":").strip().casefold()


def _split_label(block: Block) -> tuple[str, list[Segment]] | None:
    """Return (heading text, remaining segments) if the block starts with a known heading.

    A heading is the leading run of bold or underlined text (no link) of a paragraph. Text after
    it in the same paragraph is only allowed behind a colon ("**Traum:** ..."), so a sentence that
    merely starts with a bold word stays content. Newer templates are not bold: a plain paragraph
    is a heading only if it consists of a known heading with a trailing colon ("Traum:").
    """
    if block.kind != "p":
        return None
    if all(not s.href for s in block.segments):
        plain = "".join(s.text for s in block.segments).strip()
        if plain.endswith(":") and normalize_label(plain) in LABELS:
            return plain, []
    head: list[Segment] = []
    rest = list(block.segments)
    while rest and not rest[0].text.strip():
        rest.pop(0)
    while rest and not rest[0].href and (rest[0].bold or rest[0].underline):
        head.append(rest.pop(0))
    text = "".join(s.text for s in head)
    # Colon outside the bold run ("**Gedanken**:") still belongs to the heading.
    if text and rest and not rest[0].href and rest[0].text.startswith(":"):
        first = rest.pop(0)
        text += ":"
        if first.text[1:]:
            rest.insert(0, Segment(first.text[1:], first.bold, first.underline))
    if any(s.text.strip() for s in rest) and not text.rstrip().endswith(":"):
        return None
    if normalize_label(text) not in LABELS:
        return None
    return text.strip(), rest


def _block_lines(block: Block) -> list[str]:
    """Markdown lines for one block ('' for an empty paragraph)."""
    if block.kind == "empty":
        return [""]
    text = segments_to_markdown(block.segments)
    if block.kind == "li":
        indent = "    " * block.depth
        return [f"{indent}- " + text.replace("\n", f"\n{indent}  ")]
    return text.split("\n")


def _tidy(lines: list[str]) -> list[str]:
    """Strip trailing spaces, collapse blank runs and trim blank lines at both ends."""
    out: list[str] = []
    for line in lines:
        line = line.rstrip()
        if line or (out and out[-1]):
            out.append(line)
    while out and not out[-1]:
        out.pop()
    return out


def split_sections(blocks: list[Block]) -> dict[str, list[str]]:
    """Distribute blocks into section ids by Diarium template headings.

    Returns section id -> Markdown lines, in order of first appearance. Content before the first
    heading and entries without headings go to DEFAULT_SECTION. A heading without content below
    it is dropped, and so is a section left empty.
    """
    chunks: list[tuple[str, list[str], list[str]]] = [(DEFAULT_SECTION, [], [])]
    for block in blocks:
        found = _split_label(block)
        if found is None:
            chunks[-1][2].extend(_block_lines(block))
            continue
        heading, rest = found
        section, keep = LABELS[normalize_label(heading)]
        remainder = segments_to_markdown(rest)
        body = remainder.split("\n") if remainder else []
        chunks.append((section, [f"**{heading}**"] if keep else [], body))

    sections: dict[str, list[str]] = {}
    for section, head, body in chunks:
        if not _tidy(body):
            continue
        lines = _tidy([*head, *body])
        if section in sections:
            sections[section].extend(["", *lines])
        else:
            sections[section] = lines
    return sections


#endregion
