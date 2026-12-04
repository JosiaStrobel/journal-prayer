"""One-time import of a Prayer Mate JSON backup into prayer notes (see docs/konzept.md).

Usage: .venv/bin/python tools/prayermate_import.py <backup.json> <vault> [--write]
Without --write only a report of the planned changes is printed (dry run).
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from prayermate_backup import Subject, is_imported, load_backup, log_text, note_text, prayer_file_name

#region ---settings---

PLUGIN_ID = "journal-prayer"
LOG_NAME = "prayer-mate"


@dataclass
class PrayerSettings:
    """The plugin settings the import needs."""

    prayer_folder: str = "prayer"
    log_folder: str = "prayer-log"
    moc_note: str = ""


def settings_from_data(data: dict) -> PrayerSettings:
    """Folders from the plugin's data.json; missing or empty values use the defaults."""
    default = PrayerSettings()
    return PrayerSettings(
        str(data.get("prayerFolder") or default.prayer_folder).strip("/") or default.prayer_folder,
        str(data.get("prayerLogFolder") or default.log_folder).strip("/") or default.log_folder,
        str(data.get("prayerMocNote") or "").strip(),
    )


def load_settings(vault: Path) -> PrayerSettings:
    """Settings from <vault>/.obsidian/plugins/journal-prayer/data.json, else defaults."""
    path = vault / ".obsidian" / "plugins" / PLUGIN_ID / "data.json"
    if not path.is_file():
        return PrayerSettings()
    return settings_from_data(json.loads(path.read_text(encoding="utf-8")))


#endregion

#region ---plan and apply---


@dataclass
class Plan:
    """Planned files with action and text, plus notes for the report."""

    files: dict[str, tuple[str, str]] = field(default_factory=dict)  # path -> (action, text)
    renamed_titles: list[str] = field(default_factory=list)
    lists: list[str] = field(default_factory=list)

    def count(self, action: str) -> int:
        """Number of files with an action."""
        return sum(1 for a, _ in self.files.values() if a == action)


def file_action(vault: Path, path: str, text: str) -> str:
    """new, same, update (own file with other content) or skip (file not from the import)."""
    target = vault / path
    if not target.exists():
        return "new"
    existing = target.read_text(encoding="utf-8")
    if not is_imported(existing):
        return "skip"
    return "same" if existing == text else "update"


def note_title(subject: Subject, titles: set[str]) -> str:
    """`Gebet: <name>`; a name used before gets its list in brackets."""
    title = f"Gebet: {subject.name}"
    if title.lower() in titles and subject.list_name:
        title = f"Gebet: {subject.name} ({subject.list_name})"
    titles.add(title.lower())
    return title


def free_name(vault: Path, folder: str, base: str, planned: set[str]) -> str:
    """First name not planned yet and not used by a file outside the import (suffix `_2`, …)."""
    def taken(name: str) -> bool:
        target = vault / folder / f"{name}.md"
        own = target.exists() and is_imported(target.read_text(encoding="utf-8"))
        return name in planned or (target.exists() and not own)

    name, n = base, 2
    while taken(name):
        name, n = f"{base}_{n}", n + 1
    planned.add(name)
    return name


def plan_import(subjects: list[Subject], vault: Path, settings: PrayerSettings) -> Plan:
    """Decide file names, texts and actions for all notes and the prayer log."""
    plan = Plan()
    titles: set[str] = set()
    planned: set[str] = set()
    log: list[tuple[date, str]] = []
    for subject in subjects:
        title = note_title(subject, titles)
        if title != f"Gebet: {subject.name}":
            plan.renamed_titles.append(title)
        if subject.list_name and subject.list_name not in plan.lists:
            plan.lists.append(subject.list_name)
        name = free_name(vault, settings.prayer_folder, prayer_file_name(subject.name), planned)
        path = f"{settings.prayer_folder}/{name}.md"
        text = note_text(subject, title)
        plan.files[path] = (file_action(vault, path, text), text)
        if subject.last_prayed:
            log.append((subject.last_prayed, name))
    log_path = f"{settings.log_folder}/{LOG_NAME}.md"
    text = log_text(log)
    plan.files[log_path] = (file_action(vault, log_path, text), text)
    return plan


def apply_plan(plan: Plan, vault: Path) -> None:
    """Write new and updated files; nothing else is touched."""
    for path, (action, text) in plan.files.items():
        if action in ("new", "update"):
            target = vault / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8", newline="\n")


def report(plan: Plan, settings: PrayerSettings, write: bool) -> str:
    """Human-readable summary; lists every file and title that needs attention."""
    head = "Written:" if write else "Dry run (nothing written, use --write):"
    lines = [head, "  files: " + ", ".join(f"{a} {plan.count(a)}" for a in ("new", "update", "same", "skip"))]
    lines += [f"  {a:8} {p}" for p, (a, _) in plan.files.items() if a in ("update", "skip")]
    lines += [f"  title    {t}" for t in plan.renamed_titles]
    lines.append("  prayer lists in Prayer Mate order: " + ", ".join(plan.lists))
    if settings.moc_note:
        lines.append(f"  note: imported notes are not added to {settings.moc_note}")
    return "\n".join(lines)


#endregion


def main() -> int:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description="Import a Prayer Mate JSON backup into prayer notes.")
    parser.add_argument("backup", type=Path, help="Prayer Mate backup (Backup_*.json)")
    parser.add_argument("vault", type=Path, help="Obsidian vault folder")
    parser.add_argument("--write", action="store_true", help="write notes and the prayer log")
    args = parser.parse_args()
    if not args.backup.is_file():
        print(f"backup not found: {args.backup}", file=sys.stderr)
        return 1
    if not (args.vault / ".obsidian").is_dir():
        print(f"not an Obsidian vault: {args.vault}", file=sys.stderr)
        return 1
    settings = load_settings(args.vault)
    plan = plan_import(load_backup(args.backup), args.vault, settings)
    if args.write:
        apply_plan(plan, args.vault)
    print(report(plan, settings, args.write))
    return 0


if __name__ == "__main__":
    sys.exit(main())
