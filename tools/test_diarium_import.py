"""Tests for writing the Diarium import into a vault (invented example texts only)."""

import json
from pathlib import Path

import pytest

from diarium_import import (
    JournalSettings,
    apply_plan,
    build_note,
    is_imported,
    load_settings,
    plan_import,
    settings_from_data,
)


def make_export(folder: Path, entries: list[dict], media: dict[str, bytes] | None = None) -> Path:
    """Write an export folder: one JSON file per entry plus media files."""
    folder.mkdir()
    for i, entry in enumerate(entries):
        obj = {"date": entry["date"], "heading": "", "html": entry.get("html", ""), "tags": [],
               "people": [], "tracker": [], "attachments": entry.get("attachments", [])}
        (folder / f"Diarium_{i:03}.json").write_text(json.dumps([obj]), encoding="utf-8")
    for path, data in (media or {}).items():
        (folder / path).parent.mkdir(parents=True, exist_ok=True)
        (folder / path).write_bytes(data)
    return folder


@pytest.fixture
def vault(tmp_path: Path) -> Path:
    """Empty vault with a config folder."""
    (tmp_path / "vault" / ".obsidian").mkdir(parents=True)
    return tmp_path / "vault"


#region ---settings and note text---


def test_settings_from_data_keeps_order_and_adds_missing_defaults() -> None:
    data = {
        "journalFolder": "Tagebuch/",
        "sections": [{"id": "evening", "heading": "Abends"}, {"id": "dream", "heading": "Träume"}],
    }
    settings = settings_from_data(data)
    assert settings.journal_folder == "Tagebuch"
    assert list(settings.sections.items())[:3] == [
        ("evening", "Abends"),
        ("dream", "Träume"),
        ("thoughts", "Gedanken"),
    ]


def test_load_settings_without_data_json(vault: Path) -> None:
    assert load_settings(vault) == JournalSettings()


def test_build_note_in_plugin_format() -> None:
    sections = {"bible": ["**Losung:**", "Ps 23"], "dream": ["Meer"]}
    assert build_note(JournalSettings(), sections) == (
        "---\njournal-schema: 1\njournal-source: diarium\n---\n"
        "## Traum\nMeer\n\n## Bibel\n**Losung:**\nPs 23\n"
    )


def test_is_imported() -> None:
    assert is_imported("---\njournal-schema: 1\njournal-source: diarium\n---\n## Traum\n")
    assert is_imported("---\r\njournal-source: diarium\r\n---\r\n")
    assert not is_imported("---\njournal-schema: 1\n---\njournal-source: diarium\n")
    assert not is_imported("journal-source: diarium\n")


#endregion

#region ---plan and apply---


def test_dry_run_writes_nothing_then_write_creates_notes_and_media(tmp_path: Path, vault: Path) -> None:
    export = make_export(
        tmp_path / "export",
        [
            {"date": "2026-03-23T21:17:07.1", "html": "<p>Hallo</p>", "attachments": ["media/a/1.jpg"]},
            {"date": "2026-03-25T00:30:00", "html": "<p>Spät</p>"},
        ],
        {"media/a/1.jpg": b"img"},
    )
    plan = plan_import(export, vault, load_settings(vault))
    assert {p: a for p, (a, _) in plan.notes.items()} == {
        "Journal/2026/2026-03-23.md": "new",
        "Journal/2026/2026-03-24.md": "new",
    }
    assert {p: a for p, (a, _) in plan.media.items()} == {"media/diary/2026-03-23_1.jpg": "new"}
    assert not (vault / "Journal").exists()

    apply_plan(plan, vault)
    assert (vault / "Journal/2026/2026-03-23.md").read_text(encoding="utf-8") == (
        "---\njournal-schema: 1\njournal-source: diarium\n---\n"
        "## Gedanken\nHallo\n\n![[media/diary/2026-03-23_1.jpg]]\n"
    )
    assert (vault / "media/diary/2026-03-23_1.jpg").read_bytes() == b"img"

    again = plan_import(export, vault, load_settings(vault))
    assert {a for a, _ in again.notes.values()} == {"same"}
    assert {a for a, _ in again.media.values()} == {"same"}


def test_foreign_note_is_skipped_and_own_note_updated(tmp_path: Path, vault: Path) -> None:
    export = make_export(
        tmp_path / "export",
        [{"date": "2026-01-01T08:00:00", "html": "<p>a</p>"}, {"date": "2026-01-02T08:00:00", "html": "<p>b</p>"}],
    )
    day = vault / "Journal/2026"
    day.mkdir(parents=True)
    foreign = "---\njournal-schema: 1\n---\n## Gedanken\nselbst geschrieben\n"
    (day / "2026-01-01.md").write_text(foreign, encoding="utf-8")
    (day / "2026-01-02.md").write_text("---\njournal-source: diarium\n---\nalt\n", encoding="utf-8")

    plan = plan_import(export, vault, load_settings(vault))
    assert plan.notes["Journal/2026/2026-01-01.md"][0] == "skip"
    assert plan.notes["Journal/2026/2026-01-02.md"][0] == "update"
    apply_plan(plan, vault)
    assert (day / "2026-01-01.md").read_text(encoding="utf-8") == foreign
    assert "b" in (day / "2026-01-02.md").read_text(encoding="utf-8")


def test_media_conflict_and_missing_are_not_written(tmp_path: Path, vault: Path) -> None:
    export = make_export(
        tmp_path / "export",
        [{"date": "2026-02-01T08:00:00", "attachments": ["media/a/1.jpg", "media/a/2.m4a"]}],
        {"media/a/1.jpg": b"new"},
    )
    (vault / "media/diary").mkdir(parents=True)
    (vault / "media/diary/2026-02-01_1.jpg").write_bytes(b"other")
    plan = plan_import(export, vault, load_settings(vault))
    assert {p: a for p, (a, _) in plan.media.items()} == {
        "media/diary/2026-02-01_1.jpg": "conflict",
        "media/diary/2026-02-01_2.m4a": "missing",
    }
    apply_plan(plan, vault)
    assert (vault / "media/diary/2026-02-01_1.jpg").read_bytes() == b"other"
    assert not (vault / "media/diary/2026-02-01_2.m4a").exists()


def test_settings_from_vault_are_used(tmp_path: Path, vault: Path) -> None:
    plugin = vault / ".obsidian/plugins/journal-prayer"
    plugin.mkdir(parents=True)
    data = {"journalFolder": "Tagebuch", "sections": [{"id": "thoughts", "heading": "Notizen"}]}
    (plugin / "data.json").write_text(json.dumps(data), encoding="utf-8")
    export = make_export(tmp_path / "export", [{"date": "2026-02-01T08:00:00", "html": "<p>x</p>"}])
    plan = plan_import(export, vault, load_settings(vault))
    ((path, (_, text)),) = plan.notes.items()
    assert path == "Tagebuch/2026/2026-02-01.md"
    assert "## Notizen\nx\n" in text


#endregion
