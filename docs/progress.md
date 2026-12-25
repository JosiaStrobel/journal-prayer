# Fortschritt

_Aktueller Stand, kurz gehalten. Details erledigter Schritte und ältere Notizen stehen in `docs/history.md`._

## Aktueller Schritt

- [x] Plugin aus Preset angelegt (2026-12-03): TypeScript, esbuild, ESLint (obsidianmd), Vitest, i18n (en/de), Einstellungen mit `schemaVersion`, Beispielbefehl `hello`
- [x] Konzept in `docs/konzept.md` ausgearbeitet – 2026-12-03 abgestimmt (Bearbeiten im Editor, Variante B)
- [x] Beispielbefehl und Beispiel-Einstellung durch echte Funktionen ersetzen
- Teilschritt 1 (Grundlage Tagebuch):
  - [x] 1a Einstellungen `journalFolder`, Abschnitte (deklarative Liste: Überschrift, Hinweis, Reihenfolge, Löschen, Hinzufügen) – Desktop getestet
  - [x] 1b Reine Funktionen mit Tests: `src/journal/journal_path.ts` (Pfad/Datum), `src/journal/sections.ts` (Abschnitte finden, fehlende, Einfügeposition)
  - [x] 1c Leiste (CodeMirror-Panel, `src/journal/editor_extensions.ts`) – Desktop getestet
  - [x] 1d `open-today` und Tagesansicht (`src/journal/day_view.ts`, `journal.ts`) – Desktop getestet
  - [x] 1e Hinweistexte (Decoration, `editor_extensions.ts`) – Desktop getestet
  - [x] 1f Leere eingefügte Überschriften entfernen (`journal.ts`, `remove_empty_section`) – Desktop getestet
  - [x] Test auf dem Tablet (2026-12-07)
- [x] Teilschritt 2 (Gedanken mit Uhrzeit) zurückgestellt (2026-12-04); Standard-Hinweis „Gedanken“: „Was beschäftigt dich?“
- Teilschritt 3 (Bibellese):
  - [x] 3a Reine Funktionen mit Tests: `src/journal/bible_reading.ts`, `plan_append`/`append_to_section` in `sections.ts`
  - [x] 3b Quellen im Vault: `src/journal/bible_sources.ts` (Leseprotokolle, Lese-Notizen der Pläne)
  - [x] 3c Knopf „Bibellese“ in Leiste und Tagesansicht – Desktop getestet
  - [x] Test auf dem Tablet (2026-12-07)
- Teilschritt 4 (Gebet a):
  - [x] 4a Reine Funktionen mit Tests: `src/prayer/requests.ts`, `cycle.ts`, `note_name.ts`, `prayer_note.ts`
  - [x] 4b Einstellungen `prayerFolder`, `prayerLists`, `prayerCycle`, `prayerMocNote`
  - [x] 4c `src/shared/frontmatter_lines.ts` / `yaml_scalar.ts` aus MOC Tree (mit Tests)
  - [x] 4d Befehl `new-prayer-note` (`src/prayer/new_prayer_modal.ts`, `prayer_notes.ts`, `note_suggest.ts`) – Desktop getestet
  - [x] 4e Dateimenü „Gebets-Notiz anlegen“ – Desktop getestet
- Teilschritt 5 (Gebet b):
  - [x] 5a Reine Funktionen mit Tests: `prayer_log.ts`, `due.ts`, `overview.ts`, `src/shared/dates.ts` (`add_months`, `weekday`)
  - [x] 5b `prayer_log_store.ts`, `device.ts` (Gerätename per `saveLocalStorage`), Einstellung `prayerLogFolder`
  - [x] 5c Ansicht `prayer_view.ts` (+ `subjects.ts`, `src/views/press.ts`), Befehl `open-prayer-overview`, Ribbon – Desktop getestet
- Teilschritt 6 (Gebet c, abgestimmt 2026-12-04):
  - [x] 6a Reine Funktionen mit Tests: `src/prayer/request_edit.ts` (hinzufügen, abhaken, zurücknehmen, Tagebuch-Zeile), `sort_answered` in `overview.ts`
  - [x] 6b Anliegen hinzufügen: `text_modal.ts`, `request_actions.ts`, Menü der Karte, Befehl `add-prayer-request` – Desktop getestet
  - [x] 6c Erhört abhaken mit Zeile im Tagebuch (`Journal.append_to_day`) – Desktop getestet
  - [x] 6d Tab „Erhört“ mit Zurücknehmen – Desktop getestet
- Teilschritt 7 (Diarium-Import, Python in `tools/`, venv `.venv` mit pytest; Tests: `cd tools && ../.venv/bin/python -m pytest`):
  - [x] 7a `tools/diarium_html.py`: HTML → Markdown, Vorlagen-Überschriften → Abschnitte (18 Tests); am echten Export geprüft: 28 Vorlagen-Einträge sauber aufgeteilt, kein HTML-Rest
  - [x] 7b `tools/diarium_entries.py`: Zeitstempel, 03:00-Regel, Anhänge (Ziel, Abschnitt), Zusammenführen pro Tag, Export laden; 03:00-Regel nur ohne Zusammentreffen, Anhänge nach `media/diary/`
  - [x] 7c `tools/diarium_import.py <Export> <Vault> [--write]`: Einstellungen aus `data.json`, Trockenlauf mit Bericht, fremde Notizen übersprungen, Anhänge ohne Überschreiben (45 Tests); Trockenlauf PluginDev geprüft
  - [x] 7d Probelauf im Test-Vault: zweiter Lauf ändert nichts; Desktop geprüft (2026-12-04). Echter Vault (2026-12-05): zweiter Lauf ändert nichts; vorhandene Tagesnotiz unberührt. Danach Gesamtexport importiert; leere Vorlagen-Überschriften entfallen, Zuordnung um alte Varianten ergänzt (49 Tests).
  - [x] 7e Nachtrag 2026-12-07: Vorlagen-Überschriften ohne Fettdruck mit Doppelpunkt („Traum:“, ab 2026-04), neu „Gott“ → Gebet, „Danke Gott“ → Tagesrückblick (66 Tests); im echten Vault die unveränderten importierte Notizen neu geschrieben, keine Vorlagen-Zeilen mehr übrig
- [x] Abschnitt `evening` umbenannt: „Abend“ → „Tagesrückblick“, Hinweis „Wie war dein Tag? Wofür bist du dankbar?“ (Standard, `data.json` in beiden Vaults, echter Vault und Test-Vault) – in Obsidian geprüft; im echten Vault committet
- Teilschritt 8 (`format.md` für KI, abgestimmt 2026-12-04):
  - [x] 8a `src/ai/format.ts` (`render_format`), Beispiele gegen die Parser getestet
  - [x] 8b `src/ai/format_writer.ts`, Einstellungen `aiFolder`/`aiFormatFile`, Befehl `write-ai-format-file` – Desktop getestet
- Teilschritt 10 (Prayer-Mate-Import, abgestimmt 2026-12-05):
  - [x] 10a `tools/prayermate_backup.py` (Backup lesen, Notiz-/Protokolltext), pytest
  - [x] 10b `tools/prayermate_import.py` (Trockenlauf, Suffixe, Bericht), pytest
  - [x] 10c Probelauf in PluginDev, in Obsidian geprüft; Import im echten Vault (dort committet)
- Teilschritt 11 (Person nachträglich verknüpfen, abgestimmt 2026-12-05):
  - [x] Menüeintrag der Karte (kein Befehl), Auswahlfenster (`src/prayer/subject_link.ts`); Suche als `find_notes`, Link mit `title` als Anzeigetext (auch beim Anlegen) – Desktop getestet
- Teilschritt 12 (Tag für Personen, abgestimmt 2026-12-05):
  - [x] `src/prayer/note_search.ts` (Sortierung, Tests), Einstellung `personTag` – Desktop getestet
- [x] Tab „All“ zeigt die verknüpfte Person (`prayer-subject`) unter dem Titel (Link-Symbol, Tippen öffnet die Personennotiz; nicht auflösbar: blass, `unlink`) – Desktop getestet
- Teilschritt 13 (Anliegen ablegen, abgestimmt 2026-12-05):
  - [x] 13a `requests.ts` (`state`, `[-]`, `archived_on`), `request_edit.ts` (`close_request`, `switch_closed`, `reopen_request`) mit Tests
  - [x] 13b Ablegen, Tab „Answered“ mit zwei aufklappbaren Bereichen (`src/prayer/answered_tab.ts`, Zustand pro Gerät), Wechseln, `format.md` – Desktop getestet
- Teilschritt 14 (Nachfragen und Deadline, abgestimmt 2026-12-05):
  - [x] 14a `requests.ts` (`[?]`, `ask_on`, `deadline`, `needs_ask`, `is_active`, `ask_since`), `request_edit.ts` (`mark_ask`, `set_deadline`, `reopen_request` mit abgelaufener Deadline) mit Tests
  - [x] 14b zweites Menü je Anliegen (`show_request_menu`), `date_modal.ts`, Datumsfeld beim Anlegen
  - [x] 14c Tab „Ask“ (`src/prayer/ask_tab.ts`), Hinweis in „All“, „bis <Datum>“ auf Karten, `format.md` – Desktop getestet (mit 13)
  - [x] 14d Kartenmenü bleibt hinter dem Anliegen-Menü offen, nur ein Anliegen-Menü (`open_request_menu`) – Desktop getestet
- Teilschritt 15 (Eigenschaften bearbeiten, abgestimmt 2026-12-05):
  - [x] `src/prayer/note_edit.ts` (`edit_prayer_note`, Tests), `prayer_fields.ts` (Person, Liste, Zyklus-Auswahl, auch beim Anlegen), `edit_prayer_modal.ts`; Menüeintrag „Edit prayer note …“ ersetzt „Link person“ (`subject_link.ts` entfernt) – Desktop getestet
- [x] Kartenmenü-Reihenfolge: Add request, Edit prayer note, Open note – Desktop getestet
- [x] Suchfeld in „All“, „Ask“, „Answered“ (`matches_query` in `overview.ts`, Tests; `request_search_texts`) – Desktop getestet
- [x] Anzeige-Name ohne „Gebet: “ (`strip_title_prefix`, `prayer_name`) – Desktop getestet
- [x] Pausieren von Notizen (`prayer-paused`, `set_plain` in `frontmatter_lines.ts`) und Listen (`pausedLists`, Überschrift, Einstellungen), `format.md` – Desktop getestet
- [x] `add-prayer-request` mit Auswahl der Gebets-Notiz (`src/prayer/prayer_note_pick.ts`), Knöpfe „New prayer note“/„Add request“ in der Übersicht – Desktop getestet
- [x] „Due“ als Namenskacheln mit Detail (Back, Prayed, Random next, More; `src/prayer/due_tab.ts`, `pick_random_next` mit Tests), „All“ mit aufklappbaren Karten; Kartenmenü nach `subject_menu.ts`, gemeinsame Teile `subject_parts.ts`, Tab „All“ in `all_tab.ts`; Detail ohne Tabs/Knöpfe, gelb nach „Prayed“, Felder je Anliegen; Kachel-Layout umschaltbar (pro Gerät); Eindrücke (`src/prayer/impressions.ts` mit Tests, `## Impressions` + Tagebuch-Zeile, `format.md`) – Desktop getestet

- [x] Anliegen bearbeiten („Edit …“: Text, Deadline, Update mit Tagebuch-Zeile; `edit_request_modal.ts`, `edit_request`/`update_journal_lines` in `request_edit.ts`) und mehrzeilige Anliegen (`requests.ts`: `text_end`, `first_line`) – Desktop getestet
- [x] Notizen mit Emoji-Kennzeichen (`NOTE_MARKS`: 🔄 Update, ✅ Erhörung, 🗃️ Ablegen), ungekennzeichnete eingerückte Zeilen = Text; Anzeige weiterer Zeilen (`render_text_more`), `format.md` – Desktop getestet
- [x] Listen im Textfeld (`list_text.ts` mit Tests, `list_textarea.ts`), „Add update …“ als eigener Menüeintrag (aus „Edit …“ herausgenommen) – Desktop getestet
- [x] Tab „All“: Knopf „Expand all“/„Collapse all“ über den Karten (`render_toggle_all` in `all_tab.ts`; beim Suchen ausgeblendet, Zustand nur solange die Ansicht offen ist) – Desktop getestet
- [x] Tab „All“: Anliegen in aufgeklappten Karten antippbar (Tippen/Gedrückthalten = Anliegen-Menü; `press_request` in `subject_parts.ts`, auch von „Due“ genutzt) – Desktop getestet
- [x] Farbige Symbole im Anliegen-Menü (`item_color` in `menu_tooltips.ts`, Klassen `journal-prayer-icon-<farbe>`; braucht internes `MenuItem.dom`, sonst grau) – Desktop getestet
- [x] Einstellung „Date format“ (`dateFormat`, moment.js, Standard `dd DD.MM.YY`; `src/views/date_text.ts`) für alle kurzen Daten (Journal-Zeitleiste und Suche, Leiste, Gebetsübersicht, Meldung); Zeitleiste mit Jahres-Überschriften – Desktop getestet
- [x] Daten in der Journal-Übersicht bündig (`render_short_date`, `split_date_format` mit Tests: Wochentag/Monat so breit wie der breiteste Name, Ziffern `tabular-nums`) – Desktop getestet
- [x] Zeitleiste: Vorschau ohne Emojis (`strip_emoji` in `entry.ts`, Tests) – Desktop getestet
- [x] Anliegen-Menü: „Ask later“ unter „Add update …“, „Set deadline …“ entfernt (Deadline über „Edit …“; `date_modal.ts`, `ask_deadline`, `set_deadline` gelöscht) – Desktop getestet
- [x] Gebets-Detail: „More“ als Symbol direkt neben dem Namen statt in der unteren Leiste; Kartenmenü im Detail ohne Anliegen-Einträge; Kartenmenü in „All“ mit „Pray“ (öffnet das Detail, „Back“ führt zurück nach „All“; `open_detail`/`back_tab` in `prayer_view.ts`) – Desktop getestet
- [x] Tab „Answered“: „Add closing note …“ im Menü (`add_closing_note` in `request_edit.ts` mit Tests; `- ✅`/`- 🗃️`, keine Tagebuch-Zeile) – Desktop getestet
- [x] Knöpfe vorheriger/nächster Eintrag in Leiste und Tagesansicht (`adjacent_dates` mit Tests, `Journal.neighbours` mit Cache, `BarNav` in `section_buttons.ts`) – getestet
- [x] Tagebuch-Leiste am Handy unten statt oben (`SectionBar.top = !Platform.isPhone`), über der schwebenden Navigationsleiste, bei offener Tastatur ausgeblendet (`--keyboard-height` per MutationObserver) – Handy getestet
- [x] Kompakte Tab-Leiste mit farbigen Symbolen, „Due“ statt „Due today“, Mobil nur Symbole bei schmaler Leiste (`render_tab_bar` in `prayer_view.ts`) – Desktop und Tablet getestet
- [x] „Ask“/„Answered“: auf Mobile öffnet kurzes Tippen das Menü statt der Notiz (Notiz über „Open note“; `on_press` gibt `tap` die Position mit) – Tablet getestet
- [x] „Answered“: Menüeintrag „Ask later“ (`ask_later`, entfernt `answered`/`archived`) – getestet
- [x] Farbige Symbole auch in den Menüs von „Ask“/„Answered“ (`add_menu_item` in `menu_tooltips.ts`) – getestet
- [x] „Due“-Detail: Anliegen oben, Knopfleiste unten (links Back/Prayed/Random, rechts More; `render_detail_bar`, sticky, Klasse `is-due-detail`) – Desktop und Tablet getestet, Handy offen; Abstand unten (halber Obsidian-Standard, `--size-4-4`): Leiste am PC von der Statusleiste leicht verdeckt, bewusst so gelassen
- [x] „Due“-Detail: „Prayed“ rechts unter den Anliegen (`render_prayed`, alle Plattformen); Leiste nur noch Back und Random next, mobil Random next rechts (`is-spread`), Handy als runde schwebende Knöpfe über der Navigationsleiste (`is-floating`); Handy: in Gebets- und Journal-Übersicht eine halbe Seite mehr zum Weiterscrollen (90vh statt 40vh, im Detail unter den Eindrücken) – getestet
- Teilschritt 16 (Eindrücke weitergeben, abgestimmt 2026-12-06):
  - [x] 16a `impressions.ts`: `share`/`shared_on`, `add_impression(…, share)`, `mark_shared`, `unmark_share` mit Tests
  - [x] 16b Schalter „To pass on“ neben „Save“ im „Due“-Detail, Markierung in der Eindrucksliste – Desktop getestet
  - [x] 16c Bereich „Impressions to share“ in „Ask“ (`share_section.ts`, Zahl am Tab, Suche), Menü „Passed on“/„Don't pass on“/„Open note“, `format.md` – Desktop getestet
  - [x] Mobile: Knopfleiste im „Due“-Detail ausgeblendet, solange das Eindrucksfeld den Fokus hat (CSS `:has`) – Tablet getestet
  - [x] 16d Auch „Requests to ask about“ als aufklappbarer Bereich; Zustand beider Bereiche in `ask_tab.ts` (`schemaVersion` 2, übernimmt v1) – getestet
- [x] Menü „⋯“ in der Tab-Leiste (`open_more_menu`): New prayer note, Add request, Expand/Collapse all („All“), Kachel-Layout („Due“); Knopfzeilen entfernt – Desktop getestet
- Teilschritt 16 (Journal-Übersicht, laut Konzept; nicht zu verwechseln mit „Eindrücke weitergeben“ oben):
  - [x] 16a `src/journal/entry.ts` (`parse_entry`: Klartext je Abschnitt, Anhänge, `entry_preview`, `attachment_kinds`), `src/journal/journal_search.ts` (`search_entries` mit Abschnitt/Zeitraum, Ausschnitt mit Markierungen, `group_by_month`), `fold`/`fold_indexed` nach `src/shared/fold.ts` (Tests)
  - [x] 16b `src/journal/entry_cache.ts` (Cache nach `mtime`, neu bei geänderten Abschnitten, Pause alle 50 Dateien; Tests), `journal_index.ts` (erst bei `entries()` nach `onLayoutReady`, `cachedRead`, Vault-Events → `forget` + `on_change` entprellt 1 s); in `main.ts` angelegt, noch ungenutzt – in Obsidian erst mit 16c testbar
  - [x] 16c `journal_view.ts` (Tabs Timeline/Search, Zustand pro Gerät), `entry_card.ts`, `search_tab.ts`, `src/views/paged_list.ts` (30 je Seite, Nachladen beim Scrollen), `period_range` mit Tests, Befehl `open-journal-overview`, Ribbon – Desktop getestet
  - [x] Knopf zur Journal-Übersicht vorn in der Tagebuch-Leiste und Tagesansicht (`add_overview_button` in `section_buttons.ts`, Leiste jetzt in jeder Tagebuch-Notiz) – Desktop getestet
  - [x] Suche: Wortgruppen (`query_terms`), „Ähnliche Einträge“ (`src/journal/similar_search.ts` aus bible-annotating, Tests) – Desktop getestet; Treffer nach Jahr, Schalter „Similar“, ähnliche zeitlich eingeordnet und lila markiert, Hervorhebung farbig, Datum unter dem Text – Desktop getestet
  - [x] 16d Calendar und „On this day“ (Variante C, abgestimmt 2026-12-07): `src/journal/calendar.ts` (`month_weeks`, `shift_month`, `calendar_years`, `on_this_day`, Tests), `calendar_month.ts` (kleine Monate, großes Raster), `calendar_tab.ts`, `src/views/anchor_popup.ts` (Feld unter dem Tag), `PagedList` mit Seitengröße, `fill()` lädt nach, bis die Ansicht gefüllt ist ; Einstellung `showOnThisDay` (Standard aus), Monatsleiste ersetzt im Monatsraster die Tab-Leiste – Desktop und Tablet getestet
  - [x] 16e Knopf „+“ rechts in Tab-Leiste und Monatsleiste (Today, Yesterday, Choose date …; `src/journal/new_entry.ts`, `src/views/date_modal.ts`), Befehl `open-day` – getestet
  - [x] 16f Zeitraum „Custom …“ in der Search (`custom_period`/`custom_bounds` in `journal_search.ts` mit Tests): Tag oder von–bis, einzelner Tag ohne Eintrag zeigt „Create entry“ – getestet
  - [x] 16g Calendar: Jahre aufsteigend (älteste oben, öffnet beim aktuellen Monat, ältere beim Scrollen nach oben: `fill_above`/`place` in `calendar_tab.ts`), Filterzeile Year/Month/Day (`filter_months` in `calendar.ts` mit Tests, andere Tage blass) – Desktop getestet; fester Kopf (`journal-prayer-overview-head`) mit Tab-Leiste und Filter – Desktop getestet; Kopf jetzt in allen Tabs (auch Monatsleiste), ohne Streifen darüber – Desktop getestet
- [x] Handy: flachere Leisten (30 px, Variable `--journal-prayer-bar-row`): Tab-Leisten beider Übersichten, Monatsleiste, Calendar-Filter, Search-Chips und Zeitraum, Suchfelder – Handy getestet
- [x] Calendar-Jahresübersicht: jedes Jahr als Kasten, abwechselnd Blau/Orange (fest, nach Jahreszahl; am Handy kräftiger), Jahreszahl als Plakette unter dem Kopf angepinnt, bündig am Farbstrich links (`--journal-prayer-head-height` per ResizeObserver in `journal_view.ts`; nicht in den 4-px-Rand des Kopfes schieben, der verdeckt sie), Zahl der Einträge unter den Monaten – Desktop und Handy getestet
- [x] Kopf der Journal-Übersicht: Calendar-Filter außer am Handy bündig unter den Tabs (fester Platz `journal-prayer-cal-filter-end` unter dem „+“), kleinerer Abstand Tabs → Filter bzw. Suchfeld, am Handy auch unter dem Suchfeld – getestet

- Teilschritt 17 (Anzeige der Journal-Notizen, abgestimmt 2026-12-07):
  - [x] 17a Properties ausblenden (`src/journal/note_display.ts`, Einstellung `hideJournalProperties`, CSS-Variablen `--metadata-display-*`) – Desktop getestet
  - [x] 17b Langer Titel mit Wochentag statt Inline title (`show_title` in `note_display.ts`, Einstellung `titleFormat`, `format_date_as`) – Desktop getestet
  - [x] 17c Leiste als einzeilige Toolbar: Pfeile außen, Übersicht (grau, mit Zurück-Pfeil) und Einfüge-Knöpfe je in einem Kasten mittig; farbige Symbole wie in der Übersicht (`section_icon` jetzt nur in `icons.ts`, `bible_reading_icon`); Texte nur wenn alles in eine Zeile passt (`BarFit` in `section_buttons.ts`, ResizeObserver, Klasse `is-compact`), sonst Namen per Hovern/Gedrückthalten – Desktop und Tablet getestet
  - [x] 17d Klasse `journal-prayer-note` an jeder Tagebuch-Notiz, Einstellung „Style of journal notes“ (`journalNoteStyle`: Default/Parchment, CSS in `styles.css`, Hell und Dunkel), gilt auch für Journal-Übersicht und Tagesansicht; auch weiße Flächen (Knöpfe, Eingabefelder, Code) in Pergamenttönen – Desktop und Tablet getestet; Papierstruktur (SVG-Rauschen inline, Fasern und Flecken), Leisten als Leder (Tagebuch-Leiste, Tabs, Monatsleiste) – Desktop getestet; Symbole kräftiger (Strich 2,25 px, Schatten auf Leder), Knöpfe auf dem Leder im Light Mode transparent (`--interactive-normal`) – Desktop getestet; weiterer Feinschliff möglich (Überschriften-Schrift, Initiale)
  - [x] Suche: Filter-Chips mit denselben farbigen Symbolen wie die Leiste, nur Symbole wenn die Filterzeile nicht in eine Zeile passt (`BarFit`, Namen per Hovern/Gedrückthalten), aktiv = getönt mit Akzentrahmen – Desktop getestet
  - [x] Leiste am Handy: passen auch die Symbole nicht in eine Zeile, Einfüge-Knöpfe als ein Knopf „+“ mit Menü (`is-collapsed`, `BarFit` misst zweistufig, `section_color` in `icons.ts`) – Handy getestet
  - [x] Leiste am Handy immer über der Navigationsleiste (auch wenn Obsidian sie beim Wischen ausblendet); Pfeile/Übersicht nehmen dem Editor den Fokus (`leave`), damit die Tastatur nicht aufgeht, auch „+“; nach dem Einfügen holt das Aufgehen der Tastatur den Cursor wieder in die Mitte (`recenter_on_keyboard`) – Handy getestet
  - [x] Handy: Leiste durch schwebende runde Knöpfe ersetzt (`is-floating`, Text dazwischen lesbar; Übersicht und „+“ über „nächster Eintrag“) – Handy getestet; kein Streifen mehr unten im Editor (Knöpfe `position: fixed` wie die Navigationsleiste, kein `margin-bottom` am Panel) – Handy getestet
- [x] Handy: Abstand der schwebenden Knöpfe über `--phone-buttons-bottom` (Standard: über der Navigationsleiste); das Snippet `phone-navbar-no-search-new-tab.css` im Vault (ohne Suche und „+“) setzt sie, die Knöpfe liegen dann neben der schmaleren Leiste – Handy getestet
- [x] Handy: Tippen in Tagesnotizen scrollte den Cursor aus dem Bild (Obsidians `margin-bottom: var(--safe-area-inset-bottom)` am unteren Panel enthält auf Android die Tastaturhöhe; `display: none` am Panel-Container machte CodeMirrors Scroll-Rand riesig): `margin-bottom: 0` am Container, bei offener Tastatur nur die Knöpfe ausgeblendet – Handy getestet
- [x] Sprachnotiz im Tagesrückblick: Knopf „Record“ in der Hinweiszeile (`src/journal/voice_note.ts`, `src/shared/commands.ts`, `HintWidget` in `editor_extensions.ts`), startet `voice-notes:toggle-recording` an dieser Stelle – Desktop und Tablet getestet
- [x] Sprachnotiz als Eindruck im „Due“-Detail: Knopf „Record“ neben „Save“ über die neue API von voice-notes (`src/shared/voice_notes.ts`, `append_voice_note` in `impressions.ts` mit Tests, `record_impression`/`append_draft` in `prayer_view.ts`), Audio als Link in der Zeile, `format.md` – Desktop getestet; Knopf zeigt laufende Aufnahme („Stop“, rot, pulsierend; `on_recording_change` der API, `src/views/record_button.ts`), ebenso im Tagesrückblick (`HintWidget` meldet sich an/ab) – Desktop getestet
- [x] Eindrücke im Detail: Menü (To pass on/Passed on/Don't pass on, Edit …, Delete, Open note; `impression_menu.ts`, `edit_impression`/`delete_impression`/`mark_share` mit Tests), Links anklickbar, Audio-Links als Abspielknopf (`impression_text.ts` mit Tests, `src/views/audio_button.ts`), `src/views/confirm_modal.ts` – Desktop getestet
- [x] Eindrücke teilen (beide Menüs): Share …, WhatsApp, Copy text, am Desktop „Show audio in system explorer“ (`impression_share.ts`, `share_text`/`audio_targets` mit Tests) – getestet
- [x] „Share audio …“ (nur wenn `navigator.canShare` Dateien annimmt; Desktop und Android: nicht vorhanden), „Open audio in default app“ – Desktop und Handy getestet; „Copy audio path“ (Desktop, absolut) bzw. „Copy audio file name“ (mobil), „Show audio in system explorer“ nur Desktop (`audio_mime` mit Tests) – getestet
- Teilschritt 22 (Verknüpfte Tages-Logs):
  - [x] 22a `src/journal/day_logs.ts` (`day_log_links`, `in_day_log_folder`), `parse_day_logs` in `settings.ts` (Tests)
  - [x] 22b Einstellungsgruppe `src/settings_day_logs.ts`, Link-Zeile unter dem Titel (`show_logs` in `note_display.ts`), i18n, CSS – Desktop, Tablet und Handy getestet; Testdaten `worklog/`/`devlog/` im Test-Vault
  - [x] 22c Navigation in Log-Dateien: Zeile „‹ vorheriges Log · Tagebuch · nächstes Log ›“ unter dem Titel (`day_log_of`/`log_dates` in `day_logs.ts` mit Tests, `log_nav`/`show_links` in `note_display.ts`) – Desktop getestet; mittig mit drei festen Plätzen (Raster `1fr auto 1fr`, fehlende Links als unsichtbare Platzhalter, Klasse `is-log-nav`), Daten ohne Jahr (`without_year` in `src/shared/date_format.ts` mit Tests), am Handy nur Pfeile; Mitte: Tagebuch-Symbol mit ausgeschriebenem Wochentag des Logs (Platz des längsten Namens, `render_short_date` mit Format), ohne Tagebuch-Notiz blass, kein Link – noch nicht getestet
  - [x] 22d Logs ohne Tagebuch-Notiz: Link-Zeile in der Tagesansicht (`day_view.ts`), Tagebuch-Symbol der Log-Navigation ohne Notiz blass als Link zur Tagesansicht, Calendar: Gedrückthalten zeigt Log-Links unter der Karte bzw. allein (`show_day` in `calendar_tab.ts`); Link-Zeile ausgelagert nach `src/journal/log_line.ts`, `day_logs`/`in_log_folder`/`open_path` in `journal.ts` – getestet
  - [x] 22e Log-Navigation: Tagebuch-Symbol öffnet den Kalender beim Monat des Logs (`open_journal_view(app, date)`, `show_calendar`, `show_date`; eigener Symbol-Link per `icon_action` in `log_line.ts`), Wochentag die Tagebuch-Notiz bzw. Tagesansicht – Desktop getestet
- Teilschritt 23 (Suche verbessert wie moc-tree, abgestimmt 2026-12-22, siehe Konzept „Search“):
  - [x] 23a `src/shared/text_search.ts` (`word_fold`, `term_positions`, `near_window`, `text_hits` …) aus moc-tree, Tests
  - [x] 23b `search_entries`: Satzzeichen als Wortgrenze, kurze Wörter ganz, Nähe je Abschnitt mit Rückfall, Ausschnitt an der nahen Stelle (`Snippet.part`/`terms`), verteilte Einträge als ähnliche (`similar_entries(…, spread)`) – Desktop getestet
  - [x] 23c Sprung zur Fundstelle: `entry_parts`/`mask_line` in `entry.ts`, `src/journal/text_hit.ts` (Tests), `open_hit.ts`; Karte und Menü öffnen an der Stelle; Ausschnitt am Desktop per Ziehen markierbar – Desktop getestet
  - [x] Schalter „Similar“ entscheidet allein (ohne Treffer trotzdem ähnliche); bei < 10 Treffern Hinweis „N similar hidden“ unter den Filtern mit Pfeil auf den Schalter (`render_similar_hint`/`place_hint` in `search_tab.ts`) – Desktop getestet
  - [ ] 23d Test am Handy: Sprung (Auswahl sichtbar, keine Tastatur), Hinweis antippen, Pfeil unter dem Schalter
- [x] Teilschritt 24 (Events, abgestimmt 2026-12-22, siehe Konzept „Events“; Tablet/Handy offen):
  - [x] 24a `src/journal/events.ts` (`parse_event`, `in_event_folder`, `event_length`, `event_days`, `event_day`, `events_on`, `is_long_event`, `event_span`) mit Tests; Einstellung `eventFolder` (Standard `Journal/events`, Gruppe Journal) – in Obsidian noch nicht getestet
  - [x] 24b `src/journal/event_index.ts` (`EventIndex`: aus dem `metadataCache` bei der ersten Abfrage, verworfen bei Änderungen im Event-Ordner, Listener entprellt 300 ms; in `main.ts` angelegt), `collect_events`/`affects_event_folder` in `events.ts` (Tests); Testdaten `Journal/events/` im Test-Vault (mehrtägig, eintägig, lang, Überlappung, Ende vor Start, ungültig, ohne Frontmatter)
  - [x] 24c Events in der Link-Zeile unter dem Titel (vor den Day logs) und in der Tagesansicht: Symbol, Name, gedämpft „Tag n/m“ bei mehrtägigen (`src/journal/event_line.ts`, `cls`/`note` in `LineLink`, `event_icon`), neu gezeichnet bei `EventIndex.on_change` – Desktop getestet
  - [x] 24d Event-Notiz zeigt unter Titel und Properties Zeitraum, Zahl der Tage und Einträge und die Tagebuch-Einträge als Karten, älteste zuerst (`src/journal/event_entries.ts`, `dated_in_event` in `events.ts` mit Tests, `show_event`/`fill_event` in `note_display.ts`; neu bei Änderungen an Events oder Tagebuch) – Desktop getestet
  - [x] 24e Befehl `new-event` (Von = Datum der offenen Tagebuch-Notiz, sonst heute) und „New event …“ im „+“ der Journal-Übersicht: Fenster mit Name, Von, Bis (`src/journal/new_event.ts`), Datei `<eventFolder>/<Name>.md` (`event_file_name`, `event_note_text` mit Tests; `title` nur, wenn der Name vom Dateinamen abweicht; vergeben → `_2`) – Desktop getestet
  - [x] Fenster „New event“: −/+ neben „Bis“ (ein Tag später/früher, ausgehend vom Start; zurück am Start = eintägig), Beschreibung zeigt die Zahl der Tage – Desktop getestet
  - [x] 24f Calendar: kurze Events als farbige Striche (kleine Monate: am Rand der Zelle, 1. unten, 2. links, 3. rechts, Traum-Punkt rückt hoch; Monatsraster: gestapelt unten; höchstens 3; Farbe reihum nach Start, `event_colors`, ohne Blau/Lila wegen der Akzentfarbe), lange (> 31 Tage) nur blasse Kante am Start- (links) und Endtag (rechts); Zeile über dem Monatsraster mit den langen Events des Monats („Tag 32–61/120“); Gedrückthalten zeigt Events vor den Day logs, auch an künftigen Tagen mit Event (`day_marks`, `event_colors`, `long_events_in` in `events.ts` mit Tests; `render_marks` in `calendar_month.ts`, `render_long_events` in `calendar_tab.ts`) – Desktop getestet
  - [x] „New event …“ auch im Feld unter einem Calendar-Tag (Gedrückthalten/Rechtsklick jetzt an jedem Tag, auch künftigen; Start = dieser Tag, öffnet im neuen Tab) und im Menü am langen Titel der Tagebuch-Notiz (Start = deren Datum) – Desktop getestet
  - [x] 24g `format.md`: Event-Ordner in der Dateitabelle, Abschnitt „Events“ mit Beispiel (vom Test gegen `parse_event` geprüft), Regeln (Ende inklusive, Überlappung, Links nur angezeigt) – Desktop geprüft
- [x] Doppelte Titel nach häufigem Notizwechsel: eigener Titel wird jetzt unter allen Geschwistern gesucht, Überzählige entfernt, direkt hinter den Inline title gesetzt (`own_sibling`/`place_after` in `note_display.ts`) – Desktop, Tablet und Handy getestet
- [x] „+“ statt Pfeil, wenn es keinen nächsten Eintrag gibt (`BarNav.create`, `open_today` in `new_entry.ts`, `src/views/choice_modal.ts`) und Nachtregel vor 4:00 (`src/journal/night.ts` mit Tests) – ohne Test in Obsidian committet, Nacht-Dialog ungetestet
- [x] Verlinken: „Copy name“/„Copy link“ im Kartenmenü, Befehle „Copy name of current note“/„Copy link to current note“ (`src/shared/clipboard.ts`, `copy_text` dorthin verschoben; „Copy link“ der Journal-Karten meldet jetzt „Link copied.“), Menü am langen Titel der Tagebuch-Notiz (`title_menu` in `note_display.ts`); Tagebuch-Links mit Pfad und Datum bzw. langem Titel als Anzeigetext (`journal_wikilink`, `src/journal/journal_link.ts`), Befehl `copy-journal-link-long` – Desktop und Handy getestet

## Notizen zur Sitzung

- 2026-12-16: Wunsch, Schlaf-/Routinezeiten (Aufwachen, Aufstehen … Schlafengehen) und Sport zu tracken, bewusst nicht in journal-prayer: eigenes Plugin `day-rhythm` angelegt (Konzept dort, GitHub `JosiaStrobel/day-rhythm`). Das Worklog-Skript erfasst es schon über den Glob für `PluginDev/.obsidian/plugins/*`.

- 2026-12-22: Testdaten der Suche in `Journal/2020/` (2020-03-01 bis -07, je „Test N (…)“: Satzzeichen, kurze Wörter, nah/weit/verschiedene Abschnitte, Ausschnitt an der nahen Stelle); `Journal/2023–2026` sind echte Daten aus dem privaten Vault (vom Nutzer kopiert).

- 2026-12-23: Demo-Vault für Screenshots per Skript (außerhalb von PluginDev, Ordner mit
  `.demo-vault`-Marker, Skript schreibt nur dort). Dabei „Current round since 3 days“ (Germanismus)
  → „Round started 3 days ago“ in `en.ts` – im Demo-Vault getestet.

## Bekannte Probleme

- `keep_menus_below` (Anliegen-Menü über dem Kartenmenü) nutzt das interne `Menu.dom`; fehlt es nach einem Obsidian-Update, schließt das Kartenmenü beim Tippen ins Anliegen-Menü wieder wie früher.
- `item_color` (farbige Symbole im Anliegen-Menü) nutzt das interne `MenuItem.dom`; fehlt es, bleiben die Symbole grau.
- Tagebuch-Leiste am Handy nutzt Obsidians interne CSS-Variablen `--keyboard-height` (inline an `<html>`), `--navbar-height`, `--navbar-bottom-offset` und die Klassen `is-floating-nav`/`auto-full-screen`/`is-hidden-nav` (Stand 1.15.1); ändern sie sich, verdeckt die Navigationsleiste die Leiste oder sie bleibt bei offener Tastatur sichtbar.

- Anzeige der Journal-Notizen (17) nutzt Obsidians interne CSS-Variablen `--metadata-display-editing`/`--metadata-display-reading` und die Klasse `.inline-title`; ändern sie sich, sind Properties bzw. Dateiname wieder sichtbar.

- Schwebende Knöpfe am Handy überschreiben Obsidians `margin-bottom` an `.cm-panels-bottom` (Stand 1.16.2); ändert Obsidian die Regel (z. B. höhere Spezifität), springt die Ansicht beim Tippen wieder. In 1.16.2 so eingetreten, Selektor in `styles.css` verlängert – am Handy getestet 2026-12-25.
- „Native interface“ (Obsidian 1.16, nur Handy, Standard an): Android zeichnet Navigationsleiste und Menüs selbst; das Snippet `phone-navbar-*.css` wirkt nicht auf die native Leiste und schwebende Knöpfe werden teils verdeckt. Ausgeschaltet („Settings → Interface → Native interface“) liegen sie wieder richtig. Fallback eingebaut (2026-12-25): alle Menüs über `dom_menu()` (`setUseNativeMenu(false)`), Knöpfe über der nativen Leiste per `body.is-phone.has-native-chrome` (interne Klasse, Stand 1.16.2) – am Handy getestet 2026-12-25. Ausnahme: In der Seitenleiste am Handy (eigene Web-View, interne Body-Klasse `is-sidebar-web-view`) bleiben Menüs nativ, sonst klappt Obsidian sie zu; das Anliegen-Menü öffnet dort ohne das Kartenmenü dahinter – Vorsichtsmaßnahme, in der Seitenleiste nicht getestet (die Gebetsansicht öffnet am Handy immer als Tab).

- Snippets `phone-navbar-*.css` (Vault) nutzen Obsidians interne Klassen `.mobile-navbar-action-*` (Stand 1.15.1); ändern sie sich, ist die Leiste wieder vollständig und die Knöpfe liegen neben statt über ihr.

- Knopf „Record“ im Tagesrückblick nutzt das interne `app.commands` (`executeCommandById`); fehlt es, erscheint kein Knopf.
- Knopf „Record“ bei den Eindrücken nutzt das interne `app.plugins.getPlugin`; fehlt es, erscheint kein Knopf.
- „Show audio in system explorer“ und „Open audio in default app“ nutzen die internen `app.showInFolder`/`app.openWithDefaultApp` (Stand 1.15.1); fehlen sie, gibt es den Eintrag nicht.

- Teilschritt 18 (Runden und Verblassen, abgestimmt 2026-12-09, siehe Konzept):
  - [x] 18a `src/prayer/rounds.ts` (`round_state`, `fade_days`, `fade_level`) und `days_between` in `src/shared/dates.ts`, mit Tests (in Obsidian erst ab 18c sichtbar)
  - [x] 18b `Subject` mit `cycle: Cycle | null`, `latest`, `round`, `fade` (`apply_rounds` in `subjects.ts`); Einstellung `prayerCycle` entfernt (`schemaVersion` 2), neu `showRoundAge`; Zyklus-Feld „Round (default)“ (leer = kein `prayer-cycle`, auch beim Anlegen); Status in „All“: „Gebetet <Datum>“ statt nächstem Termin; `format.md` – in Obsidian noch nicht getestet
  - [x] 18c Tab „Open“ (id `due` bleibt), neuer Tab „Prayed“ (am längsten her zuerst, Verblassen per `is-fade-0…3`), „Random next“ immer aus „Open“, „Back“ zum Tab der Kacheln, Hinweise bei leeren Tabs, Dauer der Runde unter der Listen-Überschrift (`round_age`); Farben des Verblassens am Desktop abgestimmt (kräftiger, Rand nah an der Füllung, Dark Mode stärker) – übrige Testschritte offen
  - [x] 18e Ein Tab „Pray“ statt „Open“/„Prayed“ (`render_by_area`/`render_by_list` in `prayer_view.ts`): ohne Überschriften zwei Bereiche, nach Listen je Liste offene oben und gebetete darunter (Layout `schemaVersion` 3); „Aktuelle Runde seit …“ bzw. „Neue Runde startet morgen“ – Desktop getestet; danach Liste als ein Raster auf grauem Grund, Überschrift in der ersten Zelle (`journal-prayer-group`, `contain: size`) – Desktop getestet
  - [ ] 18d Test auf Tablet und Handy
- Teilschritt 19 (Listen bearbeiten, abgestimmt 2026-12-10, siehe Konzept):
  - [x] 19a `src/prayer/list_settings.ts` (hinzufügen, umbenennen, verschieben, löschen) mit Tests; `group_by_list` mit `keep_empty`
  - [x] 19b Listen-Menü an den Überschriften in „Pray“ und „All“ (`src/prayer/list_menu.ts`): Rename (schreibt `prayer-list` zeilenweise), Move up/down, Pause/Resume, Add prayer note (Liste vorausgewählt), Delete; nicht eingestellte Listen grau/kursiv, „Add to prayer lists“, beim Verschieben eingestellt; „All“ ohne Kreis-Symbol auf den Karten; aus der Übersicht angelegte Notizen werden nicht geöffnet – Desktop getestet
  - [x] 19c „Add prayer list“ im Menü „More“; leere Listen in „All“ mit „No prayer notes yet“ – Desktop getestet
  - [x] 19d Kartenmenü: „Remove from list“, „Delete prayer note …“ (`trashFile`, Rückfrage) – Desktop getestet
  - [ ] 19e Test auf Tablet und Handy
- Teilschritt 20 (Gebetsfeuer, abgestimmt 2026-12-10, siehe Konzept):
  - [x] 20a `src/prayer/prayer_fire.ts` (`prayer_days`, `fire_level`) mit Tests
  - [x] 20b `Subject.fire` (Tage je Anliegen), `render_fire` in `subject_parts.ts`: Flamme in Detail (oben rechts im Anliegen) und „Answered“; Aufflackern nach „Prayed“ (`fire_burst` in `prayer_view.ts`, nach Neuzeichnen fortgesetzt), stärker bei neuer Stufe, aus bei „Reduce motion“ – Desktop getestet, Tablet/Handy offen
  - [x] 20c `[prayed-before:: n]` am Anliegen wird zur Zählung addiert (Parser, `prayer_days`, `format.md`); Stufe 7 ab 120 Tagen, größere Schritte ab 30 Tagen, Größe stetig: Wurzel bis 120 Tage, danach linear (`fire_size_px`); ab 100 Tagen zwei überlappende Flammen mit der Zahl darin – Desktop getestet, Tablet/Handy offen
- [x] Teilschritt 21 (Audio der Eindrücke nach Ordnerregeln von voice-notes, 2026-12-14): `note_path` (Pfad des Anliegens) an `record` – Desktop getestet
- [x] Einstellungen neu gruppiert (Journal, Prayer, Prayer log, General, AI tools), „+“ von „Sections“ und „Prayer lists“ in der ankündigenden Zeile, Schalter der Gebets-Listen zeigt „aktiv“ statt „pausiert“ – Desktop getestet 2026-12-14
- [x] Titel neuer Gebets-Notizen aus der Einstellung „Prayer note title“ (`prayerTitle`, Standard `Gebet: {name}`) statt aus der Sprache (`prayer_title`/`strip_title_template` in `note_name.ts` mit Tests, `set_prayer_title`) – Desktop getestet
- [x] Gebets-Detail: „Back“ kehrt an die vorherige Scrollposition von „Pray“ bzw. „All“ zurück statt an den Seitenanfang (`remember_back` in `prayer_view.ts`) – Desktop getestet
- [x] „Pray“ nach Listen: Listen-Kästen mit Rahmen, im Dark Mode heller (11 % Textfarbe), Listennamen gelb (Light Mode 70 % Gelb mit Textfarbe, Dark Mode 65 % Gelb mit Schwarz; nicht eingestellte Listen grau) – Desktop getestet

## Veröffentlichen

Abgestimmt 2026-12-23 (Ablauf und Lehren aus marked-transcript). ID `journal-prayer` und Name im
Katalog frei. Repo auf public gestellt 2026-12-23 (History bleibt, echte Namen nur in den Dateien
ersetzen). Offene Tests auf Tablet/Handy kein Hindernis für 0.1.0; `tools/` bleibt im Repo.

- [x] `LICENSE` (0-BSD, eigener Name), `version-bump.mjs` (Zeilenumbruch am Ende), `release.yml`
  (`checkout@v7`, `setup-node@v7`) aus dem Preset
- [x] Echte Namen in Dateien durch Platzhalter ersetzt (`progress.md`, `konzept.md`, `tools/test_prayermate_import.py`)
- [x] `:has(` in `styles.css` (7×) durch Klassen ersetzt (Katalog-Warnung) – Desktop getestet 2026-12-23;
  Handy offen: schwebende Knöpfe ohne Streifen unten, ohne nächsten Eintrag, „Due“-Leiste beim Tippen
- [x] README auf Englisch mit Screenshots `docs/images/journal-note.png` (Desktop, gekürzt, mit Section bar), `journal-calendar.png` (Phone-Ansicht, Okt–Dez, kompakt), `prayer-detail.png` (neben `prayer-phone.png`, gleiche Höhe) und
  `prayer-phone.png` (Desktop mit `app.emulateMobile(true)`, Fenster ~400 px breit, vorher schmal
  ziehen, sonst Tablet-Oberfläche), „Network use and privacy“, Import-Werkzeuge in `tools/`.
  Screenshots aus dem Demo-Vault (`tools/make_demo_vault.py <vault> [--today] [--write]`,
  erfundene englische Inhalte, relativ zu heute; auch für die Katalog-Screenshots)
- [x] Teilschritt 25 (Standardwerte nach Sprache, siehe Konzept „Einstellungen“): 25a
  `default_settings(lang)`, `parse_settings(raw, defaults)` mit Tests; 25b `plugin.defaults`,
  Speichern beim ersten Start, Einstellungsseite, README, `format.md` – PluginDev geprüft
  (unverändert, 2026-12-23); `BratTest` (Obsidian auf Englisch, per BRAT): `data.json` gleich bei
  der Installation mit englischen Werten geschrieben, Tagesnotiz mit englischen Abschnitten –
  nach Neustart auf Deutsch unverändert (`data.json` nicht neu geschrieben) – geprüft 2026-12-23
- [x] Tag `0.1.0` von Hand (Version stand schon auf 0.1.0), Workflow ok, Release-Notizen, veröffentlicht 2026-12-23
- [x] BRAT-Test im Vault `BratTest` – funktioniert (2026-12-23)
- [x] Einreichen abgelehnt: „&“ im Namen nicht erlaubt (nur Bindestrich, Plus, Klammern). 0.1.1: Name
  „Journal and Prayer“, neue Short description (Abschnitte, Calendar, Search, Runden)
- [x] Eingereicht auf community.obsidian.md (2026-12-23, Version 0.1.1), Listing: Categories Calendar,
  Dates, Search; Long description; Screenshots aus `docs/images/`; Symbol `book-heart`
- [x] Obsidian Check 0.1.1 (2026-12-23): bestanden; Hinweise Vault Enumeration und Clipboard gewollt
  (README ergänzt), zwei CSS-Lint-Warnungen (`text-decoration`, `column-gap`) in `74fc25a` behoben,
  wirksam ab 0.1.2
- [x] 0.1.2 (2026-12-25): Schreiben am Handy mit Obsidian 1.16.2, Fallback für das Native interface; veröffentlicht
- [ ] Ergebnis der Prüfung abwarten, Rückmeldungen per neuem Release beheben

## Offen

- iOS (ungetestet; Android-Handy getestet 2026-12-25): Sperre gegen das zweite `contextmenu` beim Gedrückthalten auf 2000 ms erhöht
  (`src/views/press.ts`), weil Obsidian es dort erst nach 0,8–1,2 s sendet. Auf einem iPhone prüfen: langes
  Halten öffnet das Menü nur einmal.
- `src/journal/calendar_tab.ts` hat ~360 Zeilen: bei Gelegenheit aufteilen (z. B. Monatsansicht mit Leiste und Event-Zeile in ein eigenes Modul).
- `src/prayer/prayer_view.ts` hat ~490 Zeilen (Richtwert 200–300): bei Gelegenheit aufteilen (z. B. Tab-Leiste und „Open“/„Prayed“ in eigene Module).

- voice-notes wird zum Veröffentlichen zu `marked-transcript` umbenannt (geplant, Ablauf in
  `voice-notes/docs/progress.md`, „Veröffentlichen“). Hier umgestellt 2026-12-23 (gebaut, Lint und
  Tests ok, mit dem umbenannten Plugin am Desktop getestet): `src/shared/voice_notes.ts` →
  `src/shared/marked_transcript.ts` (`marked_transcript_api`, `MarkedTranscriptApi`,
  `getPlugin('marked-transcript')`), `RECORD_COMMAND` → `marked-transcript:toggle-recording`,
  Tooltips „(Marked Transcript)“, Konzept und Kommentare. Nur gemeinsam mit dem umbenannten Plugin
  übertragen; mit dem alten fehlen die Aufnahme-Knöpfe still (Rückfall). Offen: echter Vault und Tablet.

- Diarium-Export liegt in `export_diarium/` (git-ignoriert, persönliche Daten, nicht in Tests übernehmen): 101 JSON, 5 JPG, 4 M4A.

## Nächster Schritt

Veröffentlichen (siehe oben): Ergebnis der Katalog-Prüfung abwarten.
Danach Teilschritt 23d: Suche am Handy testen (siehe oben). Teilschritt 19e: Listen-Menü und Kartenmenü auf Tablet/Handy testen (Gedrückthalten in „Pray“). Teilschritt 18d: Runden in Obsidian testen (Desktop, Tablet, Handy), danach committen. Weitere Ideen: Feinschliff des Pergament-Stils (Symbole auf dem Leder, noch nicht committete Änderung in `styles.css`; Überschriften-Schrift, Initiale), Filter „mit Anhängen“/„mit Sprachnotiz“ in der Search.
