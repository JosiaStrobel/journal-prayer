# Konzept Journal & Prayer

_Einzige Stelle für Konzept und Entscheidungen._

## Ziel

Tagebuch und Gebetsliste in Obsidian, am Android-Tablet wie am PC:

- **Tagebuch:** eine Notiz pro Tag mit Abschnitten (Traum, Gedanken, Gebet, Bibelverse, Abend).
  Vorlagen werden nur angezeigt; in die Datei kommt nur, was wirklich notiert wurde. Vorbild:
  Diarium (Android), alte Einträge von dort werden importiert.
- **Gebet:** Personen und Themen mit Gebetsanliegen, die in Zyklen in einer Gebetsübersicht
  erscheinen; erhörte Anliegen abhaken und in einer Übersicht sehen. Vorbild: Prayer Mate.

Ein Plugin für beides (entschieden 2026-12-03), weil Erhörungen und Gebet ins Tagebuch des Tages
gehören. Intern getrennte Module (`src/journal/`, `src/prayer/`), damit man es später teilen könnte.

## Zusammenspiel mit anderen Plugins

Alle Kopplungen sind optional: ohne das andere Plugin fehlt nur die jeweilige Funktion.

| Plugin | Kopplung |
|---|---|
| MOC Tree | `Journal/` als angezeigter Ordner (`shownFolders`), `prayer/` als verwalteter Ordner (`watchedFolders`); Gebets-Notizen mit `title`/`aliases`; Eintrag in `children` einer Personen-Ordnernotiz (zeilenweise) |
| voice-notes | Sprachnachricht am Abend: zunächst von Hand (Cursor in den Abschnitt, voice-notes → **Einfügen**); später evtl. kleine API `record_into(file, heading)` in voice-notes |
| bible-annotating | `b:`-Verweise funktionieren ohne Kopplung. Heutige Bibellese aus den Leseprotokollen (`Bibelstudium/Gelesen`, `reading-log-schema: 1`, Zeilen `2026-11-18 Joh 3`), über das Dateiformat statt einer API |

## Tagebuch

### Ablage und Format

- `Journal/<Jahr>/<JJJJ-MM-TT>.md`, Ordner als Einstellung `journalFolder` (Standard `Journal`).
- Frontmatter nur `journal-schema: 1` (später ggf. Felder aus dem Diarium-Import, siehe unten).
- Abschnitte als `##`-Überschriften in fester Reihenfolge. Die Abschnitte sind eine Einstellung
  (Liste: interne ID, Überschrift, Hinweistext), Standard:

  | ID | Überschrift | Hinweistext (nur angezeigt) |
  |---|---|---|
  | `dream` | Traum | Was hast du geträumt? |
  | `thoughts` | Gedanken | Was beschäftigt dich? |
  | `prayer` | Gebet | Erhörungen, was Gott dir gesagt hat |
  | `bible` | Bibel | Verse, die dich angesprochen haben |
  | `evening` | Abend | Wie war dein Tag? (Sprachnachricht) |

  Überschriften auf Deutsch, weil sie Inhalt der Notiz sind; das Plugin erkennt Abschnitte über
  die Überschrift aus der Einstellung. Unbekannte Überschriften und freier Text bleiben unberührt.
- **Gedanken:** normaler Abschnitt mit freiem Text. Einträge mit Uhrzeit (Callout `> [!tip] 14:32`,
  Befehl `add-thought`) zurückgestellt (2026-12-04): vorerst nicht gebraucht, schnelle Notizen mit
  Zeitstempel kann die Gedankenablage von voice-notes; später nachrüstbar ohne Formatänderung.
- **Gebet im Tagebuch:** Beim Abhaken eines erhörten Anliegens hängt das Plugin eine Zeile an den
  Abschnitt „Gebet“ des Tages an, z. B. `- ✅ Erhört: [[prayer_anna]] – Neue Arbeitsstelle`.
- **Bibel (abgestimmt 2026-12-04):** Knopf „Bibellese“ in der Leiste jeder Tagebuch-Notiz (auch
  früherer Tage) und in der Tagesansicht hängt an den Abschnitt „Bibel“ an (legt ihn bzw. die Datei
  bei Bedarf an), nur auf Knopfdruck:

  ```markdown
  - Gelesen: `b:Hebr 2`, `b:Ps 114`
  - [[Bibelstudium/Lesepläne/Reading_plan_2/2026-11-30|Bibellese · Reading plan]]
  ```

  - Lesungen nur als Link (`b:`), nicht eingebettet (`!b:`). Quelle: alle Notizen mit
    `reading-log-schema` (≤ 1), Zeilen mit dem Datum der Tagebuch-Notiz, ohne doppelte.
  - Dazu je Leseplan ein Link zur Lese-Notiz des Tages, falls vorhanden: `<Datum>.md` im Ordner
    einer Plan-Notiz (`reading-plan-schema`, Ordner heißt wie die Plan-Notiz), bei älteren Plänen
    `Tage/<Plan>/` neben der Plan-Notiz. Link per `generateMarkdownLink` (voller Pfad, da der
    Dateiname dem der Tagebuch-Notiz gleicht), Anzeigetext mit `title` des Plans.
  - Erneutes Drücken fügt nur Neues hinzu (Stelle bzw. Link schon irgendwo in der Notiz → nicht
    nochmal); nichts Neues → Hinweis.

### Bedienung

Bearbeitet wird die normale Notiz im Obsidian-Editor (entschieden 2026-12-03, statt eigener
Ansicht mit Textfeldern wie in Diarium; so funktionieren Links, `b:`-Verweise und voice-notes
**Einfügen** am Cursor):

- Fehlende Abschnitte erscheinen als Knöpfe in einer Leiste über der Notiz; Tippen fügt die
  Überschrift an der richtigen Stelle ein und setzt den Cursor darunter.
- Unter leeren Überschriften steht der Hinweistext grau (nur Anzeige, nicht in der Datei).
- Die Datei entsteht erst beim ersten Knopf oder Gedanken; vorher zeigt „Heute“ nur die Leiste.
- Beim Verlassen entfernt das Plugin von ihm eingefügte, leer gebliebene Überschriften.

- Befehl „Heutiger Tagebucheintrag“ (`open-today`).
- Blättern zu gestern/morgen; später Kalender bzw. Übersicht wie in Diarium.

## Gebet

### Gebets-Notizen

Eine Notiz pro Person oder Thema in `prayer/` (Einstellung `prayerFolder`), vom Plugin angelegt,
für MOC Tree eine normale verwaltete Notiz. Dateiname `prayer_<name>.md` (entschieden 2026-12-04):
Name klein, Umlaute umschrieben (`ä` → `ae`, `ß` → `ss`), alles andere außer `a-z0-9` → `_`;
vergeben → `prayer_anna_2`. Angezeigt wird der `title`.

```markdown
---
title: "Gebet: Anna"
aliases:
  - "Gebet: Anna"
prayer-schema: 1
prayer-subject: "[[2026111113190001]]"
prayer-list: Familie
prayer-cycle: 1w
---
- [ ] Prüfung im Februar [created:: 2026-12-03]
- [x] Neue Arbeitsstelle [created:: 2026-10-01] [answered:: 2026-12-03]
  - Zum 1.1. die Stelle bei … bekommen
```

- `prayer-subject`: Link zur Personen-Notiz (optional; Themen wie „Gemeinde“ ohne).
- `prayer-list`: Gruppe in der Übersicht (Familie, Freunde, Gemeinde, Mission …).
- `prayer-cycle`: Dauer wie in Ripe (`1d`, `3d`, `1w`, `2w`, `1m`) oder Wochentage, englisch abgekürzt (`mon, thu`; `mon tue wed thu fri sat sun`).
- Anliegen als Aufgaben-Zeilen mit Inline-Feldern im Ripe-Stil, Feldnamen englisch
  (`created`, `answered`); eingerückte Zeilen darunter = Notizen zum Anliegen bzw. zur Erhörung.
- Text oberhalb/unterhalb der Liste bleibt dem Nutzer; das Plugin ändert nur die betroffenen Zeilen.

**Personen:** Ist die Personen-Notiz eine MOC-Ordnernotiz (`children`), trägt das Plugin die
Gebets-Notiz dort zusätzlich ein (eine Zeile, zeilenweise geschrieben). Einfache Personen-Notizen
werden nicht umgewandelt; der Link `prayer-subject` reicht (Backlink). Entschieden 2026-12-03:
Gebets-Notiz als Mittelpunkt statt Pflicht-Ordner pro Person (bestehende Notizen bleiben
unverändert, keine Ordner mit nur einem Eintrag, Themen ohne Person passen ins selbe Schema).

**Ordnernotiz für Gebet (optional, 2026-12-04):** Einstellung `prayerMocNote` (Pfad einer
MOC-Ordnernotiz, Standard leer). Ist sie gesetzt, kommt jede neue Gebets-Notiz zusätzlich in deren
`children` (zeilenweise), damit Themen ohne Person in MOC Tree keine Waisen sind.

**Anlegen:** Befehl „Neue Gebets-Notiz“ (`new-prayer-note`) mit Eingabefenster (auf Mobile oben):
Name (Pflicht, ergibt `title` „Gebet: <Name>“), Person (optional, Vorschläge nach Titel und Aliassen),
Liste, Zyklus. Im Dateimenü einer Notiz „Gebets-Notiz anlegen“ mit der Notiz als Person.

### Gebetet-Protokoll

Wann eine Person zuletzt gebetet wurde, steht **nicht** im Frontmatter (jede Änderung wäre ein
Git-Konflikt-Risiko zwischen Geräten), sondern wie das Leseprotokoll von bible-annotating in einer
Datei pro Gerät: `prayer/prayed/<Gerät>.md`, `prayer-log-schema: 1`, eine Zeile pro Gebet:
`2026-12-03 [[prayer_anna]]` (Link, damit Obsidian beim Umbenennen nachführt). Ausgewertet werden
alle Dateien zusammen.

### Gebetsübersicht (Ansicht)

- **Heute fällig:** Personen/Themen, deren letztes Gebet + Zyklus ≤ heute, nach Liste gruppiert;
  offene Anliegen sichtbar. Tippen = „gebetet“ (Protokoll), Gedrückthalten = Menü (Anliegen
  hinzufügen, erhört abhaken, Notiz öffnen, später erinnern).
- **Alle:** nach Listen, auch nicht fällige.
- **Erhört:** alle `answered`-Anliegen nach Datum, mit Notiz zur Erhörung.
- Später evtl. wie Prayer Mate „n Personen pro Tag“ je Liste statt fester Zyklen.

## Diarium-Import

- Export aus Diarium als **JSON**, eine Datei pro Eintrag, Anhänge als eigene Dateien.
- Einmaliges Python-Skript (`tools/diarium_import.py`, mit Tests), kein Befehl im Plugin.
- Ziel: `Journal/<Jahr>/<Datum>.md`; Text in einen Abschnitt (welchen, nach Probe-Export klären);
  Anhänge nach `media/` (im echten Vault über Google Drive, nicht Git), eingebettet per `![[…]]`.
- Tags, Bewertung, Ort, Wetter: nach Probe-Export entscheiden (Frontmatter oder weglassen).
- Mehrere Einträge am selben Tag: in eine Datei, getrennt mit Uhrzeit.

## Einstellungen

| Einstellung | Standard |
|---|---|
| `journalFolder` | `Journal` |
| Abschnitte (ID, Überschrift, Hinweistext) | siehe Tabelle oben |
| `prayerFolder` | `prayer` |
| `prayerMocNote` | leer |
| Gebets-Listen (Reihenfolge) | Familie, Freunde, Gemeinde, Mission |
| Standard-Zyklus | `1w` |
| Gerätename fürs Gebetet-Protokoll | gerätespezifisch (`saveLocalStorage`) |
| `aiFolder` | `.ai-context` |

## Teilschritte

1. Grundlage Tagebuch: Einstellungen, Pfad des Tages, Abschnitte lesen/schreiben (reine Funktionen
   mit Tests), Befehl `open-today`, Leiste mit Abschnitts-Knöpfen, Hinweistexte.
   Technik (entschieden 2026-12-03):
   - 1a Einstellungen; 1b reine Funktionen (Pfad, Abschnitte finden, Einfügeposition).
   - 1c Leiste als CodeMirror-Panel oben im Editor (`showPanel`), nur bei Tagebuch-Notizen; im
     Reading view keine Leiste.
   - 1d `open-today`: existiert die Notiz, wird sie geöffnet; sonst eine eigene Tagesansicht mit
     denselben Knöpfen. Der erste Knopf legt die Datei an und öffnet sie im selben Tab.
   - 1e Hinweistext als CodeMirror-Decoration in der leeren Zeile unter der Überschrift.
   - 1f Vom Plugin eingefügte Überschriften (im Speicher gemerkt) werden entfernt, wenn sie leer
     geblieben sind und die Notiz in keinem Tab mehr offen ist (1 s nach Dateiwechsel oder
     Schließen des Tabs, damit Obsidian vorher speichert); bleibt nur das Frontmatter des Plugins,
     kommt die Datei in den Papierkorb.
2. ~~Gedanken mit Uhrzeit (Befehl und Knopf)~~ – zurückgestellt (2026-12-04), siehe „Gedanken“.
3. Bibel: „Bibellese“ aus dem Leseprotokoll und Link zur Lese-Notiz.
   - 3a reine Funktionen mit Tests (Protokollzeilen eines Datums, Vorhandenes erkennen, Zeilen bauen,
     am Abschnittsende anhängen); 3b Protokolle und Lese-Notizen im Vault finden; 3c Knopf in Leiste
     und Tagesansicht.
4. Gebet a: Format der Gebets-Notizen (Parser mit Tests), Person/Thema anlegen, MOC-Eintrag.
   - 4a reine Funktionen mit Tests (Anliegen-Zeilen, Zyklus, Dateiname); 4b Einstellungen
     (`prayerFolder`, Listen, Standard-Zyklus, `prayerMocNote`); 4c `frontmatter_lines.ts` /
     `yaml_scalar.ts` aus MOC Tree; 4d Befehl `new-prayer-note` mit MOC-Eintrag; 4e Dateimenü.
5. Gebet b: Gebetet-Protokoll, Übersicht „Heute fällig“ und „Alle“.
6. Gebet c: Anliegen hinzufügen und erhört abhaken, Übersicht „Erhört“, Zeile im Tagebuch.
7. Diarium-Import (nach Probe-Export).
8. Formatbeschreibung `.ai-context/journal-prayer/format.md`.
9. Später: Kalender/Übersicht, API in voice-notes für die Abend-Sprachnachricht.

## Offen

1. Abschnitt für importierte Diarium-Texte (nach Probe-Export).
