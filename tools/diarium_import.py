"""One-time import of a Diarium JSON export into journal notes (see docs/konzept.md).

Usage: .venv/bin/python tools/diarium_import.py <export folder> <vault> [--write]
Without --write only a report of the planned changes is printed (dry run).
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from diarium_entries import group_by_day, load_export, merge_day

#region ---settings---

PLUGIN_ID = "journal-prayer"
SOURCE_LINE = "journal-source: diarium"
DEFAULT_JOURNAL_FOLDER = "Journal"
# Plugin defaults (src/settings.ts): section id -> heading, in note order
DEFAULT_SECTIONS: dict[str, str] = {
    "dream": "Traum",
    "thoughts": "Gedanken",
    "prayer": "Gebet",
    "bible": "Bibel",
    "evening": "Tagesrückblick",
}


@dataclass
class JournalSettings:
    """The plugin settings the import needs."""

    journal_folder: str = DEFAULT_JOURNAL_FOLDER
    sections: dict[str, str] = field(default_factory=lambda: dict(DEFAULT_SECTIONS))


def settings_from_data(data: dict) -> JournalSettings:
    """Read journal folder and sections from the plugin's data.json; missing parts use defaults.

    Sections missing in the settings keep their default heading and come after the configured ones,
    so no imported text is lost.
    """
    folder = str(data.get("journalFolder") or DEFAULT_JOURNAL_FOLDER).strip("/")
    sections: dict[str, str] = {}
    for item in data.get("sections") or []:
        if isinstance(item, dict) and item.get("id") and str(item.get("heading", "")).strip():
            sections.setdefault(str(item["id"]), str(item["heading"]).strip())
    for key, heading in DEFAULT_SECTIONS.items():
        sections.setdefault(key, heading)
    return JournalSettings(folder or DEFAULT_JOURNAL_FOLDER, sections)


def load_settings(vault: Path) -> JournalSettings:
    """Settings from <vault>/.obsidian/plugins/journal-prayer/data.json, else defaults."""
    path = vault / ".obsidian" / "plugins" / PLUGIN_ID / "data.json"
    if not path.is_file():
        return JournalSettings()
    return settings_from_data(json.loads(path.read_text(encoding="utf-8")))


#endregion

#region ---notes---


def note_path(settings: JournalSettings, day: date) -> str:
    """Vault path of the journal note of a day: <folder>/<year>/<yyyy-mm-dd>.md."""
    return f"{settings.journal_folder}/{day.year}/{day.isoformat()}.md"


def build_note(settings: JournalSettings, sections: dict[str, list[str]]) -> str:
    """Note text in the plugin's format: frontmatter, then non-empty sections in settings order."""
    unknown = sorted(set(sections) - set(settings.sections))
    if unknown:
        raise ValueError(f"no heading for sections {unknown}")
    blocks = [
        f"## {heading}\n" + "\n".join(sections[key]) + "\n"
        for key, heading in settings.sections.items()
        if sections.get(key)
    ]
    return f"---\njournal-schema: 1\n{SOURCE_LINE}\n---\n" + "\n".join(blocks)


def is_imported(text: str) -> bool:
    """True if the note's frontmatter marks it as created by this import."""
    match = re.match(r"---\r?\n(.*?)\r?\n---", text, re.S)
    if match is None:
        return False
    return re.search(rf"^{re.escape(SOURCE_LINE)}\s*$", match[1], re.M) is not None


#endregion

#region ---plan and apply---


@dataclass
class Plan:
    """Planned changes: notes and media files with their action."""

    notes: dict[str, tuple[str, str]] = field(default_factory=dict)  # path -> (action, text)
    media: dict[str, tuple[str, Path]] = field(default_factory=dict)  # path -> (action, source)

    def count(self, kind: str, action: str) -> int:
        """Number of notes or media files with an action."""
        items = self.notes if kind == "notes" else self.media
        return sum(1 for a, _ in items.values() if a == action)


def plan_import(export: Path, vault: Path, settings: JournalSettings) -> Plan:
    """Compare the export with the vault and decide what to write.

    Note actions: new, update (own note with other content), same, skip (note not from the import).
    Media actions: new, same, conflict (other file with that name exists), missing (not in export).
    """
    plan = Plan()
    for day, entries in group_by_day(load_export(export)).items():
        path = note_path(settings, day)
        text = build_note(settings, merge_day(entries))
        target = vault / path
        if not target.exists():
            action = "new"
        else:
            existing = target.read_text(encoding="utf-8")
            if not is_imported(existing):
                action = "skip"
            else:
                action = "same" if existing == text else "update"
        plan.notes[path] = (action, text)
        for entry in entries:
            for att in entry.attachments:
                source = export / att.source
                dest = vault / att.target
                if not source.is_file():
                    media_action = "missing"
                elif not dest.exists():
                    media_action = "new"
                else:
                    same = dest.read_bytes() == source.read_bytes()
                    media_action = "same" if same else "conflict"
                plan.media[att.target] = (media_action, source)
    return plan


def apply_plan(plan: Plan, vault: Path) -> None:
    """Write new and updated notes and copy new media files; nothing else is touched."""
    for path, (action, text) in plan.notes.items():
        if action in ("new", "update"):
            target = vault / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8", newline="\n")
    for path, (action, source) in plan.media.items():
        if action == "new":
            target = vault / path
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)


def report(plan: Plan, write: bool) -> str:
    """Human-readable summary; lists every note or file that needs attention."""
    head = "Written:" if write else "Dry run (nothing written, use --write):"
    lines = [
        head,
        "  notes: " + ", ".join(f"{a} {plan.count('notes', a)}" for a in ("new", "update", "same", "skip")),
        "  media: " + ", ".join(f"{a} {plan.count('media', a)}" for a in ("new", "same", "conflict", "missing")),
    ]
    for path, (action, _) in plan.notes.items():
        if action in ("update", "skip"):
            lines.append(f"  {action:8} {path}")
    for path, (action, source) in plan.media.items():
        if action in ("conflict", "missing"):
            lines.append(f"  {action:8} {path}  <- {source}")
    return "\n".join(lines)


#endregion


def main() -> int:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description="Import a Diarium JSON export into journal notes.")
    parser.add_argument("export", type=Path, help="unpacked export folder with Diarium_*.json")
    parser.add_argument("vault", type=Path, help="Obsidian vault folder")
    parser.add_argument("--write", action="store_true", help="write notes and copy media")
    args = parser.parse_args()
    if not any(args.export.glob("*.json")):
        print(f"no JSON files in {args.export}", file=sys.stderr)
        return 1
    if not (args.vault / ".obsidian").is_dir():
        print(f"not an Obsidian vault: {args.vault}", file=sys.stderr)
        return 1
    plan = plan_import(args.export, args.vault, load_settings(args.vault))
    if args.write:
        apply_plan(plan, args.vault)
    print(report(plan, args.write))
    return 0


if __name__ == "__main__":
    sys.exit(main())
