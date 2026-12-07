"""Tests for Diarium HTML conversion (invented example texts only, no real entries)."""

from diarium_html import parse_html, segments_to_markdown, split_sections


def sections(html: str) -> dict[str, list[str]]:
    """Parse HTML and split it into sections."""
    return split_sections(parse_html(html))


#region ---markdown---


def test_paragraphs_and_empty_separators() -> None:
    html = "<p>Eins</p><p>Zwei</p><p></p><p></p><p>Drei</p>"
    assert sections(html) == {"thoughts": ["Eins", "Zwei", "", "Drei"]}


def test_list_items() -> None:
    html = "<p>Liste:</p><ul><li>a</li><li><strong>b</strong></li></ul><p></p><p>Ende</p>"
    assert sections(html) == {"thoughts": ["Liste:", "- a", "- **b**", "", "Ende"]}


def test_nested_list() -> None:
    html = "<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>"
    assert sections(html) == {"thoughts": ["- a", "    - b", "- c"]}


def test_bold_whitespace_outside_markers() -> None:
    blocks = parse_html("<p>Das ist <strong>sehr </strong>gut</p>")
    assert segments_to_markdown(blocks[0].segments) == "Das ist **sehr** gut"


def test_underline_becomes_emphasis_and_span_color_is_dropped() -> None:
    html = '<p><u>wichtig</u> und <span style="color: #008055">grün</span></p>'
    assert sections(html) == {"thoughts": ["*wichtig* und grün"]}


def test_links() -> None:
    html = '<p>Siehe <a href="https://example.org/a?x=1&amp;y=2">Lied</a></p>'
    assert sections(html) == {"thoughts": ["Siehe [Lied](https://example.org/a?x=1&y=2)"]}
    html = '<p><a href="https://example.org">https://example.org</a></p>'
    assert sections(html) == {"thoughts": ["<https://example.org>"]}


def test_entities_and_escaping() -> None:
    html = "<p>Schwäche -&gt; Kraft</p><p># kein Titel</p><p>&lt;div&gt; bleibt Text</p>"
    assert sections(html) == {
        "thoughts": ["Schwäche -> Kraft", "\\# kein Titel", "\\<div> bleibt Text"]
    }


def test_line_break() -> None:
    assert sections("<p>a<br>b</p>") == {"thoughts": ["a", "b"]}


def test_empty_html() -> None:
    assert sections("") == {}
    assert sections("<p></p><p> </p>") == {}


#endregion

#region ---sections---


def test_current_template() -> None:
    html = (
        "<p><strong>Traum:</strong></p><p></p><p>Ein Haus am Meer.</p><p></p>"
        "<p><strong>Gedanken</strong></p><p></p><p>Ruhiger Morgen.</p><p></p>"
        "<p><strong>Losung:</strong></p><p></p><p>Ps 23,1</p><p></p>"
        "<p><strong>Bibellesplan</strong></p><p>Joh 3</p>"
    )
    assert sections(html) == {
        "dream": ["Ein Haus am Meer."],
        "thoughts": ["Ruhiger Morgen."],
        "bible": ["**Losung:**", "", "Ps 23,1", "", "**Bibellesplan**", "Joh 3"],
    }


def test_older_template_headings() -> None:
    html = (
        "<p><strong>Träume</strong></p><p>Fliegen.</p>"
        "<p><u>Gedanken im Gebet</u></p><p>Dank.</p>"
        "<p><strong>Reflexion der Lesung:</strong></p><p>Gen 1.</p>"
        "<p><strong>Gedanken beim Bibellesen</strong></p><p>Licht.</p>"
        "<p><strong>Tagesgeschehen</strong></p><p>Arbeit.</p>"
    )
    assert sections(html) == {
        "dream": ["Fliegen."],
        "prayer": ["**Gedanken im Gebet**", "Dank."],
        "bible": [
            "**Reflexion der Lesung:**",
            "Gen 1.",
            "",
            "**Gedanken beim Bibellesen**",
            "Licht.",
        ],
        "evening": ["**Tagesgeschehen**", "Arbeit."],
    }


def test_heading_case_and_nested_underline() -> None:
    html = "<p><strong><u>gedanken</u></strong></p><p>x</p><p><strong>TRAUM :</strong></p><p>y</p>"
    assert sections(html) == {"thoughts": ["x"], "dream": ["y"]}


def test_inline_heading_after_colon() -> None:
    html = "<p><strong>Traum:</strong> Ein Zug.</p>"
    assert sections(html) == {"dream": ["Ein Zug."]}


def test_colon_outside_bold() -> None:
    html = "<p><strong>Bibellesplan</strong>:</p><p>Joh 3</p><p><strong>Gedanken</strong>: kurz</p>"
    assert sections(html) == {"bible": ["**Bibellesplan:**", "Joh 3"], "thoughts": ["kurz"]}


def test_bold_word_starting_a_sentence_is_content() -> None:
    html = "<p><strong>Gedanken</strong> sind frei.</p><p><strong>Sicherheit</strong></p>"
    assert sections(html) == {"thoughts": ["**Gedanken** sind frei.", "**Sicherheit**"]}


def test_text_before_first_heading_goes_to_thoughts() -> None:
    html = "<p>Vorweg.</p><p><strong>Traum:</strong></p><p>Nichts.</p>"
    assert sections(html) == {"thoughts": ["Vorweg."], "dream": ["Nichts."]}


def test_repeated_section_is_merged_with_blank_line() -> None:
    html = "<p><strong>Gedanken</strong></p><p>a</p><p><strong>Traum:</strong></p><p>b</p>"
    html += "<p><strong>Gedanken</strong></p><p>c</p>"
    assert sections(html) == {"thoughts": ["a", "", "c"], "dream": ["b"]}


def test_empty_heading_section_is_dropped() -> None:
    html = "<p><strong>Traum:</strong></p><p></p><p><strong>Gedanken</strong></p><p>a</p>"
    assert sections(html) == {"thoughts": ["a"]}


def test_empty_kept_headings_are_dropped() -> None:
    html = (
        "<p><strong>Gedanken</strong></p><p>a</p>"
        "<p><strong>Losung:</strong></p><p></p><p><strong>Bibellesplan:</strong></p>"
        "<p>\u202d\u202d</p>"
    )
    assert sections(html) == {"thoughts": ["a"]}


def test_empty_kept_heading_dropped_next_to_filled_one() -> None:
    html = "<p><strong>Losung:</strong></p><p></p><p><strong>Bibellesplan</strong></p><p>Joh 3</p>"
    assert sections(html) == {"bible": ["**Bibellesplan**", "Joh 3"]}


def test_invisible_characters_are_removed() -> None:
    html = "<p>\u202dJoh 3\u202c</p><p>\U0001F468\u200d\U0001F469</p>"
    assert sections(html) == {"thoughts": ["Joh 3", "\U0001F468\u200d\U0001F469"]}


def test_old_template_variants() -> None:
    html = (
        "<p><strong>Gedanken beim Gebet:</strong></p><p>Dank.</p>"
        "<p><strong>Tagesgeschen:</strong></p><p>Arbeit.</p>"
        "<p><strong>Leseplan:</strong></p><p>Joh 3</p>"
    )
    assert sections(html) == {
        "prayer": ["**Gedanken beim Gebet:**", "Dank."],
        "evening": ["**Tagesgeschen:**", "Arbeit."],
        "bible": ["**Leseplan:**", "Joh 3"],
    }


#endregion


#region ---plain headings---


def test_plain_template_headings_with_colon() -> None:
    html = (
        "<p>Traum:</p><p>Ein Zug.</p><p></p><p>Gott:</p><p></p><p>Gedanken:</p><p></p>"
        "<p>Danke Gott:</p><ul><li>Sonne</li></ul><p>Bibellesplan:</p><p>Joh 3</p>"
    )
    assert sections(html) == {
        "dream": ["Ein Zug."],
        "evening": ["**Danke Gott:**", "- Sonne"],
        "bible": ["**Bibellesplan:**", "Joh 3"],
    }


def test_plain_paragraphs_stay_content() -> None:
    html = "<p>Gedanken</p><p>Predigt:</p><p>Traum: ein Zug.</p>"
    html += "<p><a href='https://x.de'>Gott:</a></p>"
    assert sections(html) == {
        "thoughts": ["Gedanken", "Predigt:", "Traum: ein Zug.", "[Gott:](https://x.de)"]
    }


def test_plain_god_heading_goes_to_prayer() -> None:
    assert sections("<p>Gott:</p><p>Vertrau mir.</p>") == {"prayer": ["**Gott:**", "Vertrau mir."]}


#endregion
