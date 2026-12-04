"""Tests for Diarium entries (invented example texts only, no real entries)."""

import json
from datetime import date, datetime
from pathlib import Path

import pytest

from diarium_entries import (
    entry_from_json,
    group_by_day,
    journal_day,
    load_export,
    merge_day,
    parse_timestamp,
)


def raw(stamp: str, html: str = "<p>Text</p>", attachments: list[str] | None = None) -> dict:
    """Build a Diarium JSON object like the export."""
    return {
        "date": stamp,
        "heading": "",
        "html": html,
        "tags": [],
        "people": [],
        "tracker": [],
        "attachments": attachments or [],
    }


#region ---timestamps---


def test_parse_timestamp_with_seven_fraction_digits() -> None:
    assert parse_timestamp("2025-12-11T07:25:06.1323482") == datetime(2025, 12, 11, 7, 25, 6, 132348)


def test_parse_timestamp_without_fraction_or_seconds() -> None:
    assert parse_timestamp("2026-01-02T08:00:00") == datetime(2026, 1, 2, 8, 0, 0)
    assert parse_timestamp("2026-01-02T08:00") == datetime(2026, 1, 2, 8, 0)


def test_parse_timestamp_rejects_unknown_format() -> None:
    with pytest.raises(ValueError):
        parse_timestamp("02.01.2026 08:00")


@pytest.mark.parametrize(
    ("stamp", "day"),
    [
        ("2026-04-22T00:39:00", date(2026, 4, 21)),
        ("2026-04-22T02:59:59", date(2026, 4, 21)),
        ("2026-04-22T03:00:00", date(2026, 4, 22)),
        ("2026-01-01T01:00:00", date(2025, 12, 31)),
        ("2026-03-01T00:10:00", date(2026, 2, 28)),
    ],
)
def test_journal_day_starts_at_three(stamp: str, day: date) -> None:
    assert journal_day(parse_timestamp(stamp)) == day


#endregion

#region ---entries---


def test_entry_attachments() -> None:
    entry = entry_from_json(
        raw(
            "2026-11-29T00:30:00.5",
            attachments=["media/2026-11-29_003000500/rec_1.m4a", "media/x/100.JPG"],
        )
    )
    assert entry.day == date(2026, 11, 28)
    assert [(a.target, a.section) for a in entry.attachments] == [
        ("media/journal/2026-11-28_rec_1.m4a", "evening"),
        ("media/journal/2026-11-28_100.JPG", "thoughts"),
    ]


def test_single_entry_with_embeds() -> None:
    entry = entry_from_json(raw("2026-03-23T21:17:07", attachments=["media/a/1.jpg", "media/a/2.m4a"]))
    assert merge_day([entry]) == {
        "thoughts": ["Text", "", "![[media/journal/2026-03-23_1.jpg]]"],
        "evening": ["![[media/journal/2026-03-23_2.m4a]]"],
    }


def test_embeds_follow_each_other_without_blank_line() -> None:
    entry = entry_from_json(raw("2026-04-04T10:45:00", attachments=["m/a/1.jpg", "m/a/2.jpg"]))
    assert merge_day([entry])["thoughts"] == [
        "Text",
        "",
        "![[media/journal/2026-04-04_1.jpg]]",
        "![[media/journal/2026-04-04_2.jpg]]",
    ]


def test_merge_several_entries_with_times() -> None:
    late = entry_from_json(raw("2026-05-02T01:10:00", "<p><strong>Traum:</strong></p><p>Zug</p>"))
    morning = entry_from_json(raw("2026-05-01T07:05:00", "<p>Morgen</p>"))
    evening = entry_from_json(raw("2026-05-01T21:40:00", "<p>Abend</p>"))
    days = group_by_day([late, evening, morning])
    assert list(days) == [date(2026, 5, 1)]
    assert merge_day(days[date(2026, 5, 1)]) == {
        "thoughts": ["*07:05*", "Morgen", "", "*21:40*", "Abend"],
        "dream": ["*01:10*", "Zug"],
    }


def test_same_attachment_name_on_one_day_gets_suffix() -> None:
    a = entry_from_json(raw("2026-06-01T08:00:00", attachments=["media/a/1.jpg"]))
    b = entry_from_json(raw("2026-06-01T20:00:00", attachments=["media/b/1.jpg"]))
    merge_day([a, b])
    assert [a.attachments[0].target, b.attachments[0].target] == [
        "media/journal/2026-06-01_1.jpg",
        "media/journal/2026-06-01_1_2.jpg",
    ]


def test_entry_without_text_but_with_attachment() -> None:
    entry = entry_from_json(raw("2026-07-01T09:00:00", "", ["media/a/r.m4a"]))
    assert merge_day([entry]) == {"evening": ["![[media/journal/2026-07-01_r.m4a]]"]}


def test_load_export(tmp_path: Path) -> None:
    (tmp_path / "Diarium_2026-01-02_080000000.json").write_text(
        json.dumps([raw("2026-01-02T08:00:00")]), encoding="utf-8"
    )
    (tmp_path / "Diarium_2026-01-01_080000000.json").write_text(
        json.dumps([raw("2026-01-01T08:00:00"), raw("2026-01-01T09:00:00")]), encoding="utf-8"
    )
    assert [e.timestamp.hour for e in load_export(tmp_path)] == [8, 9, 8]


#endregion
