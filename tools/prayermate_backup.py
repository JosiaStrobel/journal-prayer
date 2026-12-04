"""Read a Prayer Mate JSON backup and build prayer note texts (pure functions, see docs/konzept.md)."""

from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

#region ---constants---

TIME_ZONE = ZoneInfo("Europe/Berlin")
SOURCE_LINE = "prayer-source: prayer-mate"
PRAYER_SCHEMA = 1
PRAYER_LOG_SCHEMA = 1
# Categories whose cards are prayer texts to pray, not requests
TEXT_CATEGORIES = {"Biblical Prayers", "Meine Beziehung zu Gott"}
# Prayer Mate priority meaning "always on the list"
ALWAYS_PRIORITY = 10000
ALWAYS_CYCLE = "1d"
UMLAUTS = {"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"}

#endregion

#region ---backup---


@dataclass
class Card:
    """One Prayer Mate card: a request or a prayer text."""

    text: str
    created: date
    answered: date | None = None


@dataclass
class Subject:
    """A person or topic with its cards."""

    name: str
    list_name: str
    cards: list[Card] = field(default_factory=list)
    last_prayed: date | None = None
    always: bool = False
    text_only: bool = False


def local_date(timestamp: str) -> date:
    """Local calendar date (Europe/Berlin) of an ISO timestamp; naive timestamps count as UTC."""
    moment = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=ZoneInfo("UTC"))
    return moment.astimezone(TIME_ZONE).date()


def parse_card(raw: dict) -> Card | None:
    """Card from its JSON object; None for prayer pack cards and empty texts."""
    text = str(raw.get("text") or "")
    if raw.get("prayerPackID") or not text.strip():
        return None
    answered = None
    if raw.get("archived") is True:
        answered = local_date(raw.get("archivedDate") or raw["createdDate"])
    return Card(text, local_date(raw["createdDate"]), answered)


def parse_backup(backup: dict) -> list[Subject]:
    """Subjects in Prayer Mate order (category, then subject `ordering`).

    Skipped: the inbox, prayer pack cards, and subjects of text categories left without text.
    """
    subjects: list[Subject] = []
    categories = sorted(backup.get("Categories") or [], key=lambda c: c.get("ordering", 0))
    for category in categories:
        list_name = str(category.get("name", "")).strip()
        text_only = list_name in TEXT_CATEGORIES
        for raw in sorted(category.get("subjects") or [], key=lambda s: s.get("ordering", 0)):
            if raw.get("isInbox"):
                continue
            cards = [c for c in map(parse_card, raw.get("cards") or []) if c is not None]
            if text_only and not cards:
                continue
            last = raw.get("lastPrayed")
            subjects.append(Subject(
                name=str(raw.get("name", "")).strip(),
                list_name=list_name,
                cards=cards,
                last_prayed=local_date(last) if last else None,
                always=(raw.get("priorityLevel") or 0) >= ALWAYS_PRIORITY,
                text_only=text_only,
            ))
    return subjects


def load_backup(path: Path) -> list[Subject]:
    """Subjects of a backup file."""
    return parse_backup(json.loads(path.read_text(encoding="utf-8")))


#endregion

#region ---note text---


def prayer_file_name(name: str) -> str:
    """Base file name like the plugin (src/prayer/note_name.ts): `prayer_juergen_mueller`."""
    slug = "".join(UMLAUTS.get(c, c) for c in name.lower())
    slug = "".join(c for c in unicodedata.normalize("NFD", slug) if not unicodedata.combining(c))
    slug = re.sub(r"[^a-z0-9]+", "_", slug).strip("_")
    return f"prayer_{slug}" if slug else "prayer"


def format_scalar(value: str) -> str:
    """Plain YAML scalar if safe, else double-quoted (like `format_scalar` in yaml_scalar.ts)."""
    needs_quotes = (
        value == "" or value != value.strip()
        or re.match(r"[-?:,\[\]{}#&*!|>'\"%@`]", value) is not None
        or re.match(r"(true|false|yes|no|on|off|y|n|null|~)$|[-+.]?\d", value, re.I) is not None
        or re.search(r":(\s|$)|\s#", value) is not None
    )
    return json.dumps(value, ensure_ascii=False) if needs_quotes else value


def split_lines(text: str) -> list[str]:
    """Lines of a card text with any line ending, trailing whitespace removed."""
    return [line.rstrip() for line in re.split(r"\r\n|\r|\n", text)]


def request_lines(card: Card) -> list[str]:
    """Task line with inline fields, further lines as indented notes."""
    lines = [re.sub(r"^[-*•]\s+", "", line.strip()) for line in split_lines(card.text)]
    lines = [line for line in lines if line]
    box = "x" if card.answered else " "
    task = f"- [{box}] {lines[0]} [created:: {card.created.isoformat()}]"
    if card.answered:
        task += f" [answered:: {card.answered.isoformat()}]"
    return [task] + [f"\t- {line}" for line in lines[1:]]


def text_block(card: Card) -> list[str]:
    """A prayer text as written, without leading and trailing blank lines."""
    lines = split_lines(card.text)
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    return lines


def body_lines(subject: Subject) -> list[str]:
    """Note body: prayer texts separated by blank lines, or requests (open first, then answered)."""
    if subject.text_only:
        blocks = [text_block(c) for c in subject.cards]
        return [line for i, b in enumerate(blocks) for line in ([""] if i else []) + b]
    open_cards = sorted((c for c in subject.cards if not c.answered), key=lambda c: c.created)
    done = sorted((c for c in subject.cards if c.answered), key=lambda c: c.answered or c.created)
    return [line for card in open_cards + done for line in request_lines(card)]


def note_text(subject: Subject, title: str) -> str:
    """Complete prayer note in the plugin's format, marked as imported."""
    lines = ["---", f"title: {format_scalar(title)}", "aliases:", f"  - {format_scalar(title)}",
             f"prayer-schema: {PRAYER_SCHEMA}", SOURCE_LINE]
    if subject.list_name:
        lines.append(f"prayer-list: {format_scalar(subject.list_name)}")
    if subject.always:
        lines.append(f"prayer-cycle: {ALWAYS_CYCLE}")
    lines.append("---")
    return "\n".join(lines + body_lines(subject)) + "\n"


def log_text(entries: list[tuple[date, str]]) -> str:
    """Prayer log of the import: one line `YYYY-MM-DD [[link]]` per entry, sorted."""
    head = f"---\nprayer-log-schema: {PRAYER_LOG_SCHEMA}\n{SOURCE_LINE}\n---\n"
    return head + "".join(f"{d.isoformat()} [[{link}]]\n" for d, link in sorted(entries))


def is_imported(text: str) -> bool:
    """True if the frontmatter marks the file as written by this import."""
    match = re.match(r"---\r?\n(.*?)\r?\n---", text, re.S)
    return match is not None and re.search(rf"^{re.escape(SOURCE_LINE)}\s*$", match[1], re.M) is not None


#endregion
