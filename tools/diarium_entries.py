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

DAY_START_HOUR = 3  # entries before 03:00 belong to the previous day, if it has no entry
MEDIA_FOLDER = "media/diary"
IMAGE_SECTION = "thoughts"
AUDIO_SECTION = "evening"
AUDIO_EXTENSIONS = {".m4a", ".mp3", ".ogg", ".opus", ".wav", ".aac", ".webm", ".3gp", ".amr"}

#endregion

#region ---entries---


@dataclass
class Attachment:
    """An attachment file of an entry: path inside the export, section and target in the vault."""

    source: str
    section: str
    target: str = ""  # set by group_by_day, depends on the journal day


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


def is_early(stamp: datetime, day_start_hour: int = DAY_START_HOUR) -> bool:
    """True for timestamps after midnight but before the journal day starts."""
    return stamp.hour < day_start_hour


def attachment_for(source: str) -> Attachment:
    """Section for an attachment: audio goes to the evening section, everything else to thoughts."""
    is_audio = PurePosixPath(source).suffix.lower() in AUDIO_EXTENSIONS
    return Attachment(source=source, section=AUDIO_SECTION if is_audio else IMAGE_SECTION)


def media_target(source: str, day: date) -> str:
    """Vault path of an attachment: media folder, journal day and original file name."""
    return f"{MEDIA_FOLDER}/{day.isoformat()}_{PurePosixPath(source).name}"


def entry_from_json(obj: dict[str, Any]) -> Entry:
    """Convert one Diarium JSON object (date, html, attachments, ...) into an Entry."""
    stamp = parse_timestamp(obj["date"])
    return Entry(
        timestamp=stamp,
        day=stamp.date(),
        sections=split_sections(parse_html(obj.get("html") or "")),
        attachments=[attachment_for(a) for a in obj.get("attachments") or []],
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


def assign_days(entries: list[Entry]) -> None:
    """Set the journal day of each entry in place.

    An entry before DAY_START_HOUR moves to the previous day unless another entry already lives
    there; then it keeps its calendar day, so entries do not collide through this rule. Early
    entries are handled in time order.
    """
    occupied = {e.timestamp.date() for e in entries if not is_early(e.timestamp)}
    for entry in sorted(entries, key=lambda e: e.timestamp):
        entry.day = entry.timestamp.date()
        if not is_early(entry.timestamp):
            continue
        previous = entry.day - timedelta(days=1)
        if previous not in occupied:
            entry.day = previous
        occupied.add(entry.day)


def _set_targets(entries: list[Entry]) -> None:
    """Set attachment targets of one day; equal names get a numeric suffix."""
    seen: set[str] = set()
    for entry in entries:
        for att in entry.attachments:
            target, n = media_target(att.source, entry.day), 2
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
    Expects attachment targets from group_by_day.
    """
    ordered = sorted(entries, key=lambda e: e.timestamp)
    with_time = len(ordered) > 1
    merged: dict[str, list[str]] = {}
    for entry in ordered:
        for key, lines in _entry_sections(entry).items():
            chunk = [f"*{entry.timestamp:%H:%M}*", *lines] if with_time else lines
            target = merged.setdefault(key, [])
            target.extend(["", *chunk] if target else chunk)
    return merged


def group_by_day(entries: list[Entry]) -> dict[date, list[Entry]]:
    """Assign journal days and attachment targets, then group entries by day (ascending)."""
    assign_days(entries)
    days: dict[date, list[Entry]] = {}
    for entry in sorted(entries, key=lambda e: e.timestamp):
        days.setdefault(entry.day, []).append(entry)
    for day_entries in days.values():
        _set_targets(day_entries)
    return dict(sorted(days.items()))


#endregion
