"""Tests for writing the Prayer Mate import into a vault (invented example data only)."""

import json
from datetime import date
from pathlib import Path

import pytest

from prayermate_backup import Card, Subject
from prayermate_import import PrayerSettings, apply_plan, load_settings, plan_import, report


@pytest.fixture
def vault(tmp_path: Path) -> Path:
    """Empty vault with a config folder."""
    (tmp_path / "vault" / ".obsidian").mkdir(parents=True)
    return tmp_path / "vault"


SUBJECTS = [
    Subject("Lydia", "Familie", [Card("Arbeit", date(2026, 7, 20))], last_prayed=date(2026, 9, 13)),
    Subject("Lydia", "SOBS Leute"),
    Subject("Anna", "Familie"),
]


def test_load_settings(vault: Path) -> None:
    assert load_settings(vault) == PrayerSettings()
    config = vault / ".obsidian" / "plugins" / "journal-prayer"
    config.mkdir(parents=True)
    (config / "data.json").write_text(json.dumps(
        {"prayerFolder": "/Gebet/", "prayerLogFolder": "", "prayerMocNote": "Gebet.md"}))
    assert load_settings(vault) == PrayerSettings("Gebet", "prayer-log", "Gebet.md")


def test_plan_names_titles_and_log(vault: Path) -> None:
    plan = plan_import(SUBJECTS, vault, PrayerSettings())
    assert list(plan.files) == [
        "prayer/prayer_lydia.md", "prayer/prayer_lydia_2.md", "prayer/prayer_anna.md",
        "prayer-log/prayer-mate.md",
    ]
    assert plan.count("new") == 4
    assert plan.renamed_titles == ["Gebet: Lydia (SOBS Leute)"]
    assert plan.lists == ["Familie", "SOBS Leute"]
    assert plan.files["prayer-log/prayer-mate.md"][1].endswith("2026-09-13 [[prayer_lydia]]\n")


def test_user_files_are_kept_and_rerun_is_stable(vault: Path) -> None:
    (vault / "prayer").mkdir()
    own = vault / "prayer" / "prayer_anna.md"
    own.write_text("---\ntitle: Meine Anna\n---\n", encoding="utf-8")
    plan = plan_import(SUBJECTS, vault, PrayerSettings())
    assert "prayer/prayer_anna_2.md" in plan.files
    apply_plan(plan, vault)
    assert own.read_text(encoding="utf-8") == "---\ntitle: Meine Anna\n---\n"

    again = plan_import(SUBJECTS, vault, PrayerSettings())
    assert list(again.files) == list(plan.files)
    assert again.count("same") == 4


def test_changed_import_is_update_and_foreign_log_is_skipped(vault: Path) -> None:
    apply_plan(plan_import(SUBJECTS, vault, PrayerSettings()), vault)
    (vault / "prayer-log" / "prayer-mate.md").write_text("---\nprayer-log-schema: 1\n---\n")
    changed = [Subject("Lydia", "Familie", [Card("Neu", date(2026, 8, 1))])] + SUBJECTS[1:]
    plan = plan_import(changed, vault, PrayerSettings("prayer", "prayer-log", "Gebet.md"))
    assert plan.files["prayer/prayer_lydia.md"][0] == "update"
    assert plan.files["prayer-log/prayer-mate.md"][0] == "skip"
    text = report(plan, PrayerSettings("prayer", "prayer-log", "Gebet.md"), write=False)
    assert "skip     prayer-log/prayer-mate.md" in text
    assert "not added to Gebet.md" in text
