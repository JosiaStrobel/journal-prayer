"""Diarium entries: timestamps, journal day, attachments and merging entries of one day."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path, PurePosixPath
from typing import Any

from diarium_html import parse_html, split_sections

#region ---constants---

DAY_START_HOUR = 3  # entries before 03:00 belong to the previous day
MEDIA_FOLDER = "media/journal"
IMAGE_SECTION = "thoughts"
AUDIO_SECTION = "evening"
AUDIO_EXTENSIONS = {".m4a", ".mp3", ".ogg", ".opus", ".wav", ".aac", ".webm", ".3gp", ".amr"}

#endregion

#region ---entries---


@dataclass
class Attachment:
    """An attachment file of an entry: path inside the export and target path in the vault."""

    source: str
    target: str
    section: str


@dataclass
class Entry:
    """One Diarium entry, converted to sections of Markdown lines."""

    timestamp: datetime
    day: date
    sections: dict[str, list[str]]
    attachments: list[Attachment] = field(default_factory=list)


def parse_timestamp(text: str) -> datetime:
    """Parse Diarium's local timestamp, which may carry more than 6 fraction digits."""
    match = re.fullmatch(r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)(?:\.(\d+))?", text.strip())
    if match is None:
        raise ValueError(f"unknown timestamp format: {text!r}")
    base, fraction = match.groups()
    stamp = datetime.fromisoformat(base)
    if fraction:
        stamp = stamp.replace(microsecond=int(fraction[:6].ljust(6, "0")))
    return stamp


def journal_day(stamp: datetime, day_start_hour: int = DAY_START_HOUR) -> date:
    """Journal day of a timestamp; the day starts at day_start_hour."""
    return (stamp - timedelta(hours=day_start_hour)).date()


def attachment_for(source: str, day: date) -> Attachment:
    """Target path and section for an attachment; audio goes to the evening section."""
    name = PurePosixPath(source).name
    is_audio = PurePosixPath(name).suffix.lower() in AUDIO_EXTENSIONS
    return Attachment(
        source=source,
        target=f"{MEDIA_FOLDER}/{day.isoformat()}_{name}",
        section=AUDIO_SECTION if is_audio else IMAGE_SECTION,
    )


def entry_from_json(obj: dict[str, Any]) -> Entry:
    """Convert one Diarium JSON object (date, html, attachments, ...) into an Entry."""
    stamp = parse_timestamp(obj["date"])
    day = journal_day(stamp)
    return Entry(
        timestamp=stamp,
        day=day,
        sections=split_sections(parse_html(obj.get("html") or "")),
        attachments=[attachment_for(a, day) for a in obj.get("attachments") or []],
    )


def load_export(folder: Path) -> list[Entry]:
    """Read all Diarium_*.json files of an export folder (each holds a list of entries)."""
    entries: list[Entry] = []
    for path in sorted(folder.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        for obj in data if isinstance(data, list) else [data]:
            entries.append(entry_from_json(obj))
    return entries


#endregion

#region ---days---


def embed_line(attachment: Attachment) -> str:
    """Obsidian embed for an attachment."""
    return f"![[{attachment.target}]]"


def _dedupe_targets(entries: list[Entry]) -> None:
    """Give attachments with the same target name on one day a numeric suffix."""
    seen: set[str] = set()
    for entry in entries:
        for att in entry.attachments:
            target, n = att.target, 2
            stem, suffix = target.rsplit(".", 1) if "." in target else (target, "")
            while target in seen:
                target = f"{stem}_{n}.{suffix}" if suffix else f"{stem}_{n}"
                n += 1
            att.target = target
            seen.add(target)


def _entry_sections(entry: Entry) -> dict[str, list[str]]:
    """Sections of an entry with its attachment embeds appended."""
    sections = {key: list(lines) for key, lines in entry.sections.items()}
    for att in entry.attachments:
        lines = sections.setdefault(att.section, [])
        if lines and not lines[-1].startswith("![["):
            lines.append("")
        lines.append(embed_line(att))
    return sections


def merge_day(entries: list[Entry]) -> dict[str, list[str]]:
    """Merge the entries of one day into sections, ordered by time.

    With several entries each contribution starts with its time in italics (``*07:25*``).
    Attachment targets are made unique in place.
    """
    ordered = sorted(entries, key=lambda e: e.timestamp)
    _dedupe_targets(ordered)
    with_time = len(ordered) > 1
    merged: dict[str, list[str]] = {}
    for entry in ordered:
        for key, lines in _entry_sections(entry).items():
            chunk = [f"*{entry.timestamp:%H:%M}*", *lines] if with_time else lines
            target = merged.setdefault(key, [])
            target.extend(["", *chunk] if target else chunk)
    return merged


def group_by_day(entries: list[Entry]) -> dict[date, list[Entry]]:
    """Group entries by journal day, days in ascending order."""
    days: dict[date, list[Entry]] = {}
    for entry in sorted(entries, key=lambda e: e.timestamp):
        days.setdefault(entry.day, []).append(entry)
    return days


#endregion
