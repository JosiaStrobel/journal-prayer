"""Tests for Diarium entries (invented example texts only, no real entries)."""

import json
from datetime import date, datetime
from pathlib import Path

import pytest

from diarium_entries import (
    entry_from_json,
    group_by_day,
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


#endregion

#region ---journal days---


def days_of(*stamps: str) -> list[str]:
    """Journal day per timestamp after group_by_day, in input order."""
    entries = [entry_from_json(raw(s)) for s in stamps]
    group_by_day(entries)
    return [e.day.isoformat() for e in entries]


@pytest.mark.parametrize(
    ("stamp", "day"),
    [
        ("2026-04-22T00:39:00", "2026-04-21"),
        ("2026-04-22T02:59:59", "2026-04-21"),
        ("2026-04-22T03:00:00", "2026-04-22"),
        ("2026-01-01T01:00:00", "2025-12-31"),
        ("2026-03-01T00:10:00", "2026-02-28"),
    ],
)
def test_early_entry_moves_to_free_previous_day(stamp: str, day: str) -> None:
    assert days_of(stamp) == [day]


def test_early_entry_stays_when_previous_day_has_entry() -> None:
    assert days_of("2026-04-21T14:12:00", "2026-04-22T00:39:00") == ["2026-04-21", "2026-04-22"]


def test_chain_of_early_entries_without_daytime_entries_all_move() -> None:
    assert days_of("2026-06-23T00:43:00", "2026-06-24T00:43:00", "2026-06-25T00:40:00") == [
        "2026-06-22",
        "2026-06-23",
        "2026-06-24",
    ]


def test_chain_after_daytime_entry_keeps_calendar_days() -> None:
    stamps = ("2026-04-21T14:12:00", "2026-04-22T00:39:00", "2026-04-23T00:34:00")
    assert days_of(*stamps) == ["2026-04-21", "2026-04-22", "2026-04-23"]


def test_early_entry_may_still_share_its_calendar_day() -> None:
    stamps = ("2026-05-01T09:00:00", "2026-05-02T01:00:00", "2026-05-02T09:00:00")
    assert days_of(*stamps) == ["2026-05-01", "2026-05-02", "2026-05-02"]


#endregion

#region ---entries---


def one_day(entry_obj: dict) -> dict[str, list[str]]:
    """Merge a single raw entry like the import does."""
    entries = [entry_from_json(entry_obj)]
    (day_entries,) = group_by_day(entries).values()
    return merge_day(day_entries)


def test_entry_attachments() -> None:
    entry = entry_from_json(
        raw(
            "2026-11-29T00:30:00.5",
            attachments=["media/2026-11-29_003000500/rec_1.m4a", "media/x/100.JPG"],
        )
    )
    group_by_day([entry])
    assert entry.day == date(2026, 11, 28)
    assert [(a.target, a.section) for a in entry.attachments] == [
        ("media/diary/2026-11-28_rec_1.m4a", "evening"),
        ("media/diary/2026-11-28_100.JPG", "thoughts"),
    ]


def test_single_entry_with_embeds() -> None:
    obj = raw("2026-03-23T21:17:07", attachments=["media/a/1.jpg", "media/a/2.m4a"])
    assert one_day(obj) == {
        "thoughts": ["Text", "", "![[media/diary/2026-03-23_1.jpg]]"],
        "evening": ["![[media/diary/2026-03-23_2.m4a]]"],
    }


def test_embeds_follow_each_other_without_blank_line() -> None:
    obj = raw("2026-04-04T10:45:00", attachments=["m/a/1.jpg", "m/a/2.jpg"])
    assert one_day(obj)["thoughts"] == [
        "Text",
        "",
        "![[media/diary/2026-04-04_1.jpg]]",
        "![[media/diary/2026-04-04_2.jpg]]",
    ]


def test_merge_several_entries_with_times() -> None:
    late = entry_from_json(raw("2026-05-01T23:10:00", "<p><strong>Traum:</strong></p><p>Zug</p>"))
    morning = entry_from_json(raw("2026-05-01T07:05:00", "<p>Morgen</p>"))
    evening = entry_from_json(raw("2026-05-01T21:40:00", "<p>Abend</p>"))
    days = group_by_day([late, evening, morning])
    assert list(days) == [date(2026, 5, 1)]
    assert merge_day(days[date(2026, 5, 1)]) == {
        "thoughts": ["*07:05*", "Morgen", "", "*21:40*", "Abend"],
        "dream": ["*23:10*", "Zug"],
    }


def test_same_attachment_name_on_one_day_gets_suffix() -> None:
    a = entry_from_json(raw("2026-06-01T08:00:00", attachments=["media/a/1.jpg"]))
    b = entry_from_json(raw("2026-06-01T20:00:00", attachments=["media/b/1.jpg"]))
    group_by_day([a, b])
    assert [a.attachments[0].target, b.attachments[0].target] == [
        "media/diary/2026-06-01_1.jpg",
        "media/diary/2026-06-01_1_2.jpg",
    ]


def test_entry_without_text_but_with_attachment() -> None:
    assert one_day(raw("2026-07-01T09:00:00", "", ["media/a/r.m4a"])) == {"evening": ["![[media/diary/2026-07-01_r.m4a]]"]}


def test_load_export(tmp_path: Path) -> None:
    (tmp_path / "Diarium_2026-01-02_080000000.json").write_text(
        json.dumps([raw("2026-01-02T08:00:00")]), encoding="utf-8"
    )
    (tmp_path / "Diarium_2026-01-01_080000000.json").write_text(
        json.dumps([raw("2026-01-01T08:00:00"), raw("2026-01-01T09:00:00")]), encoding="utf-8"
    )
    assert [e.timestamp.hour for e in load_export(tmp_path)] == [8, 9, 8]


#endregion
