"""Tests for reading a Prayer Mate backup and building note texts (invented example data only)."""

from datetime import date

from prayermate_backup import (
    Card,
    Subject,
    format_scalar,
    is_imported,
    local_date,
    log_text,
    note_text,
    parse_backup,
    prayer_file_name,
    request_lines,
)


def card(text: str, created: str = "2026-07-20T10:00:00Z", **extra) -> dict:
    """Card object as in the backup."""
    return {"text": text, "createdDate": created, "archived": False, **extra}


def subject(name: str, cards: list[dict], ordering: int = 0, **extra) -> dict:
    """Subject object as in the backup."""
    return {"name": name, "ordering": ordering, "priorityLevel": 0, "cards": cards, **extra}


def backup(*categories: dict) -> dict:
    """Backup object with categories."""
    return {"Categories": list(categories), "Feeds": [], "Metadata": {}}


#region ---parsing---


def test_local_date_converts_utc_to_berlin() -> None:
    assert local_date("2026-07-20T21:59:00Z") == date(2026, 7, 20)
    assert local_date("2026-07-20T22:30:00.123456Z") == date(2026, 7, 21)  # CEST, UTC+2
    assert local_date("2026-01-10T23:30:00Z") == date(2026, 1, 11)  # CET, UTC+1


def test_parse_backup_orders_and_skips() -> None:
    data = backup(
        {"name": "Freunde", "ordering": 2, "subjects": [
            subject("Ben", [], ordering=2, lastPrayed="2026-09-07T19:45:13Z"),
            subject("Anna ", [card("Prüfung")], ordering=1),
        ]},
        {"name": "Archive", "ordering": 0, "subjects": [subject("+++Inbox+++", [], isInbox=True)]},
        {"name": "Biblical Prayers", "ordering": 1, "subjects": [
            subject("Packs", [card("### Psalm 1", prayerPackID="p1")]),
            subject("Eigenes Gebet", [card("Herr, segne uns.", prayerPackID=None)]),
        ]},
    )
    subjects = parse_backup(data)
    assert [(s.list_name, s.name) for s in subjects] == [
        ("Biblical Prayers", "Eigenes Gebet"), ("Freunde", "Anna"), ("Freunde", "Ben"),
    ]
    assert subjects[0].text_only and not subjects[1].text_only
    assert subjects[2].last_prayed == date(2026, 9, 7) and subjects[2].cards == []


def test_archived_card_and_priority() -> None:
    data = backup({"name": "Themen", "ordering": 0, "subjects": [subject("Meine Anliegen", [
        card("Urlaub", archived=True, archivedDate="2026-09-13T20:00:59Z"),
        card("   "),
    ], priorityLevel=10000)]})
    (s,) = parse_backup(data)
    assert s.always
    assert s.cards == [Card("Urlaub", date(2026, 7, 20), date(2026, 9, 13))]


#endregion

#region ---note text---


def test_prayer_file_name_like_plugin() -> None:
    assert prayer_file_name("Jürgen Müller") == "prayer_juergen_mueller"
    assert prayer_file_name("Maxim & Esther") == "prayer_maxim_esther"
    assert prayer_file_name("René") == "prayer_rene"
    assert prayer_file_name("🙂") == "prayer"


def test_format_scalar() -> None:
    assert format_scalar("Familie") == "Familie"
    assert format_scalar("Familie, Freunde") == "Familie, Freunde"
    assert format_scalar("Gebet: Anna") == '"Gebet: Anna"'
    assert format_scalar("2026") == '"2026"'


def test_request_lines_with_notes_and_answer() -> None:
    c = Card("- Erste Zeile \r\n- Unterpunkt\r\n\r\nNoch was\n", date(2026, 8, 4), date(2026, 8, 18))
    assert request_lines(c) == [
        "- [x] Erste Zeile [created:: 2026-08-04] [answered:: 2026-08-18]",
        "\t- Unterpunkt",
        "\t- Noch was",
    ]


def test_note_text_requests_open_first() -> None:
    s = Subject("Anna", "Familie, Freunde", [
        Card("Alt erhört", date(2026, 7, 1), date(2026, 7, 5)),
        Card("Später", date(2026, 7, 21)),
        Card("Früher", date(2026, 7, 20)),
    ], always=True)
    assert note_text(s, "Gebet: Anna") == (
        "---\n"
        'title: "Gebet: Anna"\n'
        "aliases:\n"
        '  - "Gebet: Anna"\n'
        "prayer-schema: 1\n"
        "prayer-source: prayer-mate\n"
        "prayer-list: Familie, Freunde\n"
        "prayer-cycle: 1d\n"
        "---\n"
        "- [ ] Früher [created:: 2026-07-20]\n"
        "- [ ] Später [created:: 2026-07-21]\n"
        "- [x] Alt erhört [created:: 2026-07-01] [answered:: 2026-07-05]\n"
    )


def test_note_text_prayer_texts_as_paragraphs() -> None:
    s = Subject("Gebete", "Biblical Prayers", [
        Card("\nHerr, segne uns \nund behüte uns.\n", date(2026, 1, 1)),
        Card("Amen.", date(2026, 1, 2)),
    ], text_only=True)
    body = note_text(s, "Gebet: Gebete").split("---\n")[-1]
    assert body == "Herr, segne uns\nund behüte uns.\n\nAmen.\n"


def test_note_without_cards_is_frontmatter_only() -> None:
    text = note_text(Subject("Ben", "Freunde"), "Gebet: Ben")
    assert text.endswith("prayer-list: Freunde\n---\n")
    assert is_imported(text)
    assert not is_imported("---\ntitle: x\n---\nprayer-source: prayer-mate\n")


def test_log_text_sorted() -> None:
    text = log_text([(date(2026, 12, 1), "prayer_ben"), (date(2026, 8, 21), "prayer_anna")])
    assert text == (
        "---\nprayer-log-schema: 1\nprayer-source: prayer-mate\n---\n"
        "2026-08-21 [[prayer_anna]]\n2026-12-01 [[prayer_ben]]\n"
    )


#endregion
