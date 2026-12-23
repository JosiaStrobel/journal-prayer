# Konzept Journal & Prayer

_Einzige Stelle für Konzept und Entscheidungen._

## Ziel

Tagebuch und Gebetsliste in Obsidian, am Android-Tablet wie am PC:

- **Tagebuch:** eine Notiz pro Tag mit Abschnitten (Traum, Gedanken, Gebet, Bibelverse, Tagesrückblick).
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
| marked-transcript (vormals voice-notes) | Sprachnachricht am Abend: Knopf „Record“ (Mikrofon) in der Hinweiszeile des leeren Abschnitts „Tagesrückblick“ (`evening`), nur wenn marked-transcript aktiv ist. Setzt den Cursor dorthin (ohne Tastatur) und führt `marked-transcript:toggle-recording` aus; marked-transcript fügt nach dem Fenster dort ein; während einer Aufnahme rot „Stop“ wie bei den Eindrücken (2026-12-09, `on_recording_change` der API) (abgestimmt 2026-12-07, Variante A, über das interne `app.commands` mit Rückfall: kein Knopf). Eindrücke im Gebets-Detail nutzen die API von marked-transcript (siehe „Eindruck als Sprachnotiz“). Ablageort der Aufnahmen über die Ordnerregeln von marked-transcript (2026-12-14), z. B. `Journal` → `media/audios/journal`: Tagebuch braucht keine Änderung hier |
| bible-annotating | `b:`-Verweise funktionieren ohne Kopplung. Heutige Bibellese aus den Leseprotokollen (`Bibelstudium/Gelesen`, `reading-log-schema: 1`, Zeilen `2026-11-18 Joh 3`), über das Dateiformat statt einer API |
| Tages-Logs (Work log, Dev log) | Nur lesend, siehe „Verknüpfte Tages-Logs“ |

## Tagebuch

### Ablage und Format

- `Journal/<Jahr>/<JJJJ-MM-TT>.md`, Ordner als Einstellung `journalFolder` (Standard `Journal`).
- Frontmatter nur `journal-schema: 1` (später ggf. Felder aus dem Diarium-Import, siehe unten).
- **Anzeige (entschieden 2026-12-07):** Properties in Journal-Notizen in Live Preview und Reading view
  ausgeblendet (Einstellung `hideJournalProperties`, Standard an; CSS-Klasse am View-Container,
  Source mode zeigt das YAML). Statt des Inline title ein eigener, nicht editierbarer langer Titel mit
  Wochentag (moment.js-Format als Einstellung, Standard `dddd, D. MMMM YYYY`; ohne Inline title kein
  Titel); Dateiname und Tab-Titel bleiben.
- Abschnitte als `##`-Überschriften in fester Reihenfolge. Die Abschnitte sind eine Einstellung
  (Liste: interne ID, Überschrift, Hinweistext), Standard (deutsch; englisch siehe „Einstellungen“):

  | ID | Überschrift | Hinweistext (nur angezeigt) |
  |---|---|---|
  | `dream` | Traum | Was hast du geträumt? |
  | `thoughts` | Gedanken | Was beschäftigt dich? |
  | `prayer` | Gebet | Erhörungen, Eindrücke beim Beten |
  | `bible` | Bibel | Verse, die dich angesprochen haben |
  | `evening` | Tagesrückblick | Wie war dein Tag? Wofür bist du dankbar? |

  Abschnitt `evening` hieß bis 2026-12-07 „Abend“; umbenannt in „Tagesrückblick“, weil dort auch
  der Dank („Danke Gott“) steht (Einstellung und alle Notizen einmalig umgestellt).
  Überschriften auf Deutsch, weil sie Inhalt der Notiz sind; das Plugin erkennt Abschnitte über
  die Überschrift aus der Einstellung. Unbekannte Überschriften und freier Text bleiben unberührt.
- **Gedanken:** normaler Abschnitt mit freiem Text. Einträge mit Uhrzeit (Callout `> [!tip] 14:32`,
  Befehl `add-thought`) zurückgestellt (2026-12-04): vorerst nicht gebraucht, schnelle Notizen mit
  Zeitstempel kann die Gedankenablage von marked-transcript; später nachrüstbar ohne Formatänderung.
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

### Verknüpfte Tages-Logs (abgestimmt 2026-12-16)

Arbeitstagebuch (Work log) und Dev-Log für private Projekte entstehen außerhalb des Plugins: ein
eigenes Python-Skript (eigenes Repo, eigenes Konzept) fasst einmal am Tag die Claude-Code-Sitzungen
und Commits zusammen und schreibt `<Ordner>/<Jahr>/<JJJJ-MM-TT>.md`; welches Repo wohin gehört,
regelt eine Allowlist des Skripts. Das Plugin kennt nur die Ordner.

- Einstellung `linkedDayLogs` (Liste: Bezeichnung, Ordner), Standard leer = aus.
- Die Tagebuch-Notiz zeigt je Log einen Link (z. B. „Work log“), **nur wenn** die Tagebuch-Notiz
  existiert **und** die Log-Datei des Tages auch. Der Link wird nur angezeigt, nie in die Notiz
  geschrieben; es wird nie eine Tagebuch-Notiz eigens dafür angelegt.
- Stelle (entschieden 2026-12-16): kleine Link-Zeile direkt unter dem langen Datumstitel, in Live
  Preview und Reading view, auf allen Geräten gleich; Leiste und schwebende Knöpfe bleiben frei.
  Ändert sich eine Log-Datei (Sync, Skript), wird die Zeile neu gezeichnet. Einstellung als eigene
  Gruppe „Linked day logs“ (Liste mit Bezeichnung und Ordner).
- Navigation in den Logs (entschieden 2026-12-17, Variante A): Jede Tagesdatei eines eingestellten
  Logs zeigt mittig unter dem Titel „‹ <Datum>“ (vorherige vorhandene Datei desselben Logs, Tage
  ohne Log übersprungen), Tagebuch-Symbol mit ausgeschriebenem Wochentag des Logs (Symbol öffnet den Kalender der
  Journal-Übersicht beim Monat des Logs, Wochentag die Tagebuch-Notiz; fehlt sie, blass, öffnet die
  Tagesansicht; geändert 2026-12-17) und „<Datum> ›“. Daten ohne Jahr, feste Plätze (verschieben sich nicht mit
  der Länge der Daten), am Handy nur die Pfeile. Nur Anzeige, auch in der Reading view; bewusst
  keine Leiste bzw. schwebenden Knöpfe wie im Tagebuch (Logs sind kurz, weniger Aufwand).
- Logs von Tagen ohne Tagebuch-Notiz (entschieden 2026-12-17, Varianten A und B): Die Tagesansicht
  zeigt dieselbe Link-Zeile unter dem Datum; im Calendar zeigt Gedrückthalten/Rechtsklick auf einen
  Tag (bis heute) im Feld unter dem Tag die Log-Links, unter der Karte bzw. allein, wenn es keinen
  Eintrag gibt. Links öffnen wie Tippen auf den Tag im neuen Tab. Keine eigene Markierung für
  Log-Tage im Kalender.
- Grund für die Trennung vom Tagebuch: Ausschnitte des Work logs werden geteilt, automatisch
  erzeugte Einträge würden Übersicht und Kalender füllen, und Git/`~/.claude` sind für das Plugin
  tabu (offline, mobil).

### Events (abgestimmt 2026-12-22)

Ein Event (Urlaub, Freizeit, Konferenz, Geburtstag …) fasst einen oder mehrere Tage zusammen und
verknüpft automatisch die Tagebuch-Notizen dieser Tage. Abgestimmt 2026-12-22: Zeitraum mit
optionalem Ende (ein Tag = Sonderfall), nur Tagebuch-Notizen (keine Day logs), Ablage in
`Journal/events/`, Events dürfen sich überlappen.

- **Event-Notiz:** eine Notiz je Event in `<journalFolder>/events/` (Einstellung `eventFolder`,
  Standard `Journal/events`). Frontmatter `event-start: JJJJ-MM-TT`, optional `event-end` (fehlt es
  oder ist es gleich/vor dem Start → eintägig). Name = `title`, sonst Dateiname. Der Text gehört dem
  Nutzer (Rückblick, Fotos …). Notizen ohne gültiges `event-start` im Ordner werden ignoriert.
  Der Ordner zählt nicht als Tagebuch (Dateinamen sind keine Daten, `journal_date` liefert `null`).
- **Nur Anzeige, nichts wird geschrieben:** Links werden zur Laufzeit aus den Daten berechnet, so
  wie bei den Linked day logs. Verschieben oder Verlängern eines Events passt sich automatisch an;
  Tagebuch-Notizen bleiben unberührt. Nachteil: keine Backlinks oder Graph-Kanten (bei Bedarf
  später als eigener Befehl).
- **In der Tagebuch-Notiz:** Die Link-Zeile unter dem langen Titel zeigt je Event, das den Tag
  enthält, Symbol und Namen, bei mehrtägigen Events mit „Tag 3/7“ (Link zur Event-Notiz). Mehrere
  Events nebeneinander, vor den Day logs. Ebenso in der Tagesansicht (Tag ohne Eintrag).
- **In der Event-Notiz**: unter dem Titel der Zeitraum und die Tagebuch-Einträge der Tage
  als Karten wie in der Timeline (Vorschau, Tippen öffnet), Tage ohne Eintrag ausgelassen, Zahl der
  Einträge. Nur Anzeige, auch in der Reading view.
- **Anlegen**: Befehl `new-event` und Eintrag „New event …“ im „+“ der Journal-Übersicht, im Feld
  unter einem Calendar-Tag (Gedrückthalten/Rechtsklick an jedem Tag, auch künftigen; Start = dieser
  Tag) und im Menü am langen Titel der Tagebuch-Notiz;
  Fenster (am Handy oben) mit Name, Von, Bis (optional, Standard leer); ruft man es aus einer
  Tagebuch-Notiz auf, ist „Von“ deren Datum. Legt `<eventFolder>/<Name>.md` an und öffnet sie
  (Zeichen, die in Dateinamen oder Links stören, werden entfernt; `title` nur, wenn der Name dadurch
  abweicht; vergebener Name → `_2`, `_3` …).
  Neben „Bis“ setzen −/+ das Ende einen Tag früher bzw. später (ausgehend vom Start; zurück am
  Start = eintägig), die Beschreibung zeigt die Zahl der Tage. Ändern der Daten danach direkt im
  Frontmatter (Properties).
- **Calendar**: Gedrückthalten auf einen Tag zeigt die Events im Feld unter dem Tag, vor den Day
  logs; an jedem Tag, auch künftigen (Tippen auf künftige Tage öffnet weiterhin nichts). Farben reihum nach
  Start (aufeinanderfolgende und überlappende Events unterscheiden sich; ein früheres neues Event
  verschiebt die Farben der späteren, entschieden 2026-12-22). Markierung nach Länge (entschieden 2026-12-22, feste Grenze 31 Tage, keine
  Einstellung):
  - **Kurze Events** (≤ 31 Tage): farbiger Strich an jedem Tag, in den kleinen Monaten am Rand der
    Zelle (1. unten, 2. links, 3. rechts; über der Zahl verdecken sie sie), im Monatsraster
    gestapelt unten; höchstens 3. Farben ohne Blau/Lila (zu nah an der Akzentfarbe der Einträge).
  - **Lange Events** (> 31 Tage), damit sie nicht wochenlang alles einfärben: nur Start- und Endtag
    markiert (Variante B, dezenter als kurze Events), dazwischen nichts. Dazu im Monatsraster eine
    Zeile über dem Raster (Variante C) mit den langen Events, die in dem Monat laufen, z. B.
    „Semester · Tag 45–75/120“; Tippen öffnet die Event-Notiz. In der Jahresübersicht (kleine
    Monate) nur die Markierung von Start und Ende.
  - Kurze Events haben bei den höchstens 3 Strichen Vorrang.
- **KI:** `format.md` beschreibt Ordner und Felder.

### Bedienung

Bearbeitet wird die normale Notiz im Obsidian-Editor (entschieden 2026-12-03, statt eigener
Ansicht mit Textfeldern wie in Diarium; so funktionieren Links, `b:`-Verweise und marked-transcript
**Einfügen** am Cursor):

- Fehlende Abschnitte erscheinen als Knöpfe in einer Leiste über der Notiz; Tippen fügt die
  Überschrift an der richtigen Stelle ein und setzt den Cursor darunter.
- Unter leeren Überschriften steht der Hinweistext grau (nur Anzeige, nicht in der Datei).
- Die Datei entsteht erst beim ersten Knopf oder Gedanken; vorher zeigt „Heute“ nur die Leiste.
- Beim Verlassen entfernt das Plugin von ihm eingefügte, leer gebliebene Überschriften.

- Befehl „Heutiger Tagebucheintrag“ (`open-today`).
- Nachtregel (2026-12-16): Vor 4:00 Uhr (fest, wie `day-start-hour` des Worklog-Skripts) fragt
  „Today“ (Befehl, Menü „+“ der Übersicht, „+“ in der Leiste), ob der Eintrag von gestern gemeint
  ist („Today (…)“ / „Yesterday (…)“, Vorschlag gestern) – nur, wenn die Notiz von heute noch nicht
  existiert; existiert sie, öffnet sie ohne Frage.
- Blättern (entschieden 2026-12-07): In der Leiste links „‹ <Datum>“ zum vorherigen, rechts „<Datum> ›“ zum
  nächsten **vorhandenen** Eintrag (Lücken werden übersprungen), auch in der Tagesansicht; die Leiste
  erscheint damit in jeder Tagebuch-Notiz mit Nachbarn. Übersicht siehe „Journal-Übersicht“.
  Gibt es keinen nächsten Eintrag und liegt der Tag vor heute, steht rechts statt des Pfeils ein
  „+“ (2026-12-16): Es fragt „Eintrag für heute (…) anlegen?“ (nachts die Nachtregel, außer die
  offene Notiz ist schon die von gestern) und öffnet dann den Tag.
- Leiste als einzeilige Toolbar (2026-12-07): flache Knöpfe mit Symbol und Text; Pfeile ganz links
  und rechts, Übersicht, Abschnitte und Bibellese mittig dazwischen. Symbole der
  Standard-Abschnitte fest nach `id` (wie in der Journal-Übersicht: Traum Mond, Gedanken Glühbirne, Gebet Händedruck mit Herz, Bibel Buch,
  Tagesrückblick Sonnenuntergang), eigene Abschnitte `#`. Symbole farbig wie in der Übersicht
  (Traum lila, Gedanken gelb, Gebet rot, Bibel blau, Tagesrückblick orange, Bibellese cyan, eigene
  Abschnitte Akzentfarbe), Pfeile und Übersicht grau. Einfüge-Knöpfe (Abschnitte, Bibellese) in einem
  gemeinsamen Kasten, Übersicht in einem eigenen gleicher Form,
  Symbol mit kleinem Pfeil nach links davor (zurück zur Übersicht). Texte (auch die Daten
  bei vorherigem/nächstem Eintrag) nur, wenn alles in eine Zeile passt, sonst nur Symbole; Name dann
  per Hovern bzw. Gedrückthalten. Passen auch die Symbole nicht in eine Zeile (Handy), werden die
  Einfüge-Knöpfe zu einem Knopf „+“ zusammengefasst, der ein Menü mit farbigen Symbolen und Namen
  öffnet (2026-12-07, Variante B).
- Handy (2026-12-07): keine Leiste, sondern schwebende runde Symbol-Knöpfe über dem Text (fest über
  Obsidians Navigationsleiste): Pfeile in den unteren Ecken, Übersicht und „+“ übereinander über dem
  Pfeil zum nächsten Eintrag. Pfeile und Übersicht öffnen ohne Tastatur.

### Journal-Übersicht (Ansicht)

Abgestimmt 2026-12-07. Eigene Ansicht zum Finden und Überblicken; bearbeitet wird weiter im Editor.
Befehl `open-journal-overview` und Ribbon-Knopf. Kompakte Tab-Leiste wie in der Gebetsübersicht.

- **Timeline:** Einträge neueste zuerst als Karten: Datum mit Wochentag, Symbole der vorhandenen
  Abschnitte (Traum, Gedanken, Bibellese, Gebet, Anhänge), 2–3 Zeilen Vorschau. Tippen öffnet die
  Notiz, Gedrückthalten ein Menü. Stückweise nachladen beim Scrollen.
- **Calendar:** Monatsraster, Tage mit Eintrag markiert; Tippen öffnet den Tag (ohne Notiz die
  Tagesansicht). Darunter „An diesem Tag“: dasselbe Datum in früheren Jahren.
  Umsetzung (16d, abgestimmt 2026-12-07, Variante C): Tab zwischen Timeline und Search.
  Jahresübersicht mit 12 kleinen Monaten je Jahr, älteste Jahre oben (geändert 2026-12-15, vorher
  neueste oben: Monate liefen abwärts, Jahre aufwärts), öffnet beim aktuellen bzw. zuletzt gezeigten
  Monat, ältere Jahre beim Scrollen nach oben;
  Filterzeile unter der Tab-Leiste, beide bleiben beim Scrollen oben stehen (2026-12-15; Tab-Leiste bzw.
  Monatsleiste bleibt in allen Tabs oben): Auswahl „Year“, „Month“, „Day“, anfangs
  leer, frei kombinierbar; gezeigt werden nur passende Jahre und Monate (Monate ohne den Tag entfallen),
  andere Tage blass; „×“ setzt zurück. Nur solange die Ansicht offen ist, nicht gespeichert;
  jedes Jahr als Kasten, abwechselnd Blau/Orange (unabhängig von der Akzentfarbe), Jahreszahl bleibt
  als Plakette oben angepinnt, bis das nächste Jahr sie ablöst (2026-12-15);
  Tippen auf den Monatsnamen öffnet das große Monatsraster (‹ ›, „Today“, zurück zur Jahresübersicht).
  Tage mit Eintrag gefüllt (Akzentfarbe), Punkt für Tage mit Traum, heute umrandet; Woche nach der
  moment-Locale. Tippen öffnet den Tag in neuem Tab (ohne Notiz die Tagesansicht, nur bis heute),
  Gedrückthalten/Rechtsklick zeigt die Karte des Eintrags in einem Feld unter dem Tag (schließt beim
  Tippen daneben). „On this day“ aufklappbar oben im Tab (Zustand pro Gerät), nur mit Einstellung
  `showOnThisDay` (Standard aus, 2026-12-07). Monatsleiste ersetzt im Monatsraster die Tab-Leiste
  (Timeline, Jahresübersicht, ‹, Monat, ›, „Today“, Search), Monatsname höchstens ein Viertel der Breite.
- **Search:** Volltext, Filter nach Abschnitt (Mehrfachauswahl), Zeitraum und Jahr. Treffer als
  Karten mit hervorgehobenem Ausschnitt, gruppiert nach Jahr (2026-12-07, statt Monat). Gebetszeilen (Erhörungen, Eindrücke)
  über den Filter „Gebet“, kein eigener Filter.
  Umsetzung (16c, 2026-12-07): Abschnitte als Chips (Mehrfachauswahl), Zeitraum und Jahr in einer
  Auswahl (gesamter Zeitraum, letzte 30 Tage, letzte 12 Monate, einzelne Jahre); ohne Suchwort und
  Filter nur ein Hinweis statt aller Einträge. Tippen auf eine Karte öffnet die Notiz in neuem Tab,
  Gedrückthalten: Notiz öffnen, rechts daneben öffnen (nicht am Handy), Link kopieren.
  Suchsyntax und ähnliche Einträge (abgestimmt 2026-12-07, wie „Suche im Bibeltext“ in
  bible-annotating): Wörter als Wortteil (ohne Groß-/Kleinschreibung und Akzente), `"Wortgruppe"`
  zusammenhängend. Bei weniger als 10 Treffern kommen bis zu 50 „ähnliche Einträge“ dazu
  mit mindestens 60 % der Suchwörter, auch mit anderer Endung (Wortstamm) oder im Wortinneren (ab
  4 Buchstaben); Füllwörter zählen nicht. Sortiert nach Übereinstimmung, dann neueste zuerst. Kein
  Synonym-Wörterbuch.
  Schalter „Ähnliche“ bei den Filtern (pro Gerät) zeigt ähnliche Einträge auch bei vielen Treffern.
  Geändert 2026-12-22: Der Schalter entscheidet allein (Standard aus), ohne Treffer erscheinen
  ähnliche Einträge trotzdem. Bei weniger als 10 Treffern und ausgeschaltetem Schalter werden sie
  gezählt: Direkt unter den Filtern steht „N ähnliche ausgeblendet“ (lila, Tippen schaltet ein),
  ein Pfeil darüber zeigt auf den Schalter und hüpft beim Erscheinen zweimal (eigene Zeile statt
  Rahmen am Schalter, der sonst wie „aktiv“ aussähe).
  Ähnliche Einträge stehen zeitlich zwischen den Treffern (keine eigene Überschrift), markiert mit
  gestricheltem lila Rahmen, Funkel-Symbol und lila Hervorhebung (exakte Treffer gelb). Treffer-Karten:
  erst der Ausschnitt, darunter rechts Datum und Symbole in gleicher Schriftgröße.
  Suche verbessert (abgestimmt 2026-12-22, wie moc-tree, CLAUDE.md „Erprobte Muster → Textsuche“):
  Satzzeichen zählen als Wortgrenze (`"herr mein gott"` findet „Herr, mein Gott“, auch über
  Zeilenumbrüche); Suchwörter bis 3 Buchstaben nur als ganzes Wort. Nähe-Regel: Anfänge der
  Suchwörter höchstens 12 Wörter auseinander, **innerhalb eines Abschnitts** (aneinandergehängte
  Abschnitte wären keine echte Nähe; Wortgruppen wie bisher je Abschnitt). Gibt es im Filter keinen
  solchen Eintrag, gelten Einträge mit allen Wörtern irgendwo in den gewählten Abschnitten
  (Rückfall); gibt es nahe, erscheinen die verteilten als ähnliche Einträge (Übereinstimmung 1, vor
  den unscharfen). Ausschnitt aus dem Abschnitt mit der nahen Stelle, alle Vorkommen markiert.
  Sprung: Tippen auf die Trefferkarte und „Open“/„Open to the right“ im Menü öffnen die Tagesnotiz an
  der Fundstelle (Editor: markiert, kein `focus()` am Handy; Lesemodus: nur zur Zeile scrollen). Die
  Stelle wird beim Öffnen aus der Rohdatei berechnet (Abschnitt wie beim Index suchen, darin mit
  `word_fold`), der Index bleibt unverändert. Ähnliche Treffer springen zum ersten markierten Wort;
  Rückfall: Überschrift des Abschnitts, sonst Notizanfang. Kein Sprung, wenn im Ausschnitt Text
  markiert ist. Timeline-Karten öffnen wie bisher oben. „Ähnliche Einträge“ erfüllen Satzzeichen-
  und Kurzwort-Regel schon (Wortmuster, Wortinneres erst ab 4 Buchstaben). Das Suchfeld der
  Gebetsübersicht (`matches_query`) bleibt unverändert: Filter beim Tippen über kurze Texte, die
  Ganzwort-Regel würde Wortanfänge („Mü“) nicht mehr finden.
- **Eintrag anlegen (abgestimmt 2026-12-07, Variante A):** Knopf „+“ rechts in der Tab-Leiste und
  in der Monatsleiste des Calendar. Tippen öffnet ein Menü: „Today“, „Yesterday“, „Choose date …“
  (Fenster mit Datumsfeld, am Handy oben, höchstens bis heute). Öffnet den Tag in neuem Tab (Notiz
  oder Tagesansicht). Dazu Befehl `open-day` mit demselben Fenster.
- **Suche nach Datum (abgestimmt 2026-12-07, Variante B):** Zeitraum-Auswahl mit Option „Custom …“:
  Fenster mit zwei Datumsfeldern, das erste ohne Beschriftung, das zweite „To“. Bleibt „To“ leer,
  gilt nur dieser Tag. Die Auswahl zeigt danach den gewählten Tag bzw. Zeitraum (im Datumsformat der
  Einstellungen); erneut „Custom …“ ändert ihn. Gespeichert pro Gerät wie die anderen Filter
  (`YYYY-MM-DD` oder `YYYY-MM-DD..YYYY-MM-DD`). Ein einzelner Tag ohne Eintrag (bis heute) zeigt
  „Create entry“. Kein Erkennen von Daten im Suchfeld.
- **Index:** pro Eintrag Datum, Abschnitte mit Text, Anhänge; erst beim Öffnen der Ansicht nach
  `onLayoutReady` aufgebaut (`cachedRead`), Cache nach `mtime`, bei Vault-Events nur die geänderte
  Datei neu. Nur im Speicher, nichts in `data.json`. Zustand pro Gerät (letzter Tab, Filter) per
  `saveLocalStorage`.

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
  (`created`, `answered`); eingerückte Zeilen darunter = weiterer Text, gekennzeichnete Zeilen
  (`- 🔄`/`- ✅`/`- 🗃️`) = Notizen (siehe „Anliegen bearbeiten und mehrzeilig“).
- Text oberhalb/unterhalb der Liste bleibt dem Nutzer; das Plugin ändert nur die betroffenen Zeilen.

**Personen:** Ist die Personen-Notiz eine MOC-Ordnernotiz (`children`), trägt das Plugin die
Gebets-Notiz dort zusätzlich ein (eine Zeile, zeilenweise geschrieben). Einfache Personen-Notizen
werden nicht umgewandelt; der Link `prayer-subject` reicht (Backlink). Entschieden 2026-12-03:
Gebets-Notiz als Mittelpunkt statt Pflicht-Ordner pro Person (bestehende Notizen bleiben
unverändert, keine Ordner mit nur einem Eintrag, Themen ohne Person passen ins selbe Schema).

**Ordnernotiz für Gebet (optional, 2026-12-04):** Einstellung `prayerMocNote` (Pfad einer
MOC-Ordnernotiz, Standard leer). Ist sie gesetzt, kommt jede neue Gebets-Notiz zusätzlich in deren
`children` (zeilenweise), damit Themen ohne Person in MOC Tree keine Waisen sind.

**Person nachträglich verknüpfen (2026-12-05):** nur Eintrag „Link person“ im Menü der Karte
(Übersicht), kein Befehl. Auswahlliste der Notizen nach
Titel, Aliassen und Dateiname (`SuggestModal`, ohne Gebets-Notizen). Schreibt `prayer-subject`
zeilenweise (vorhandener Wert wird ersetzt, unsichere Form → nicht schreiben, Hinweis); Link per
`generateMarkdownLink`, mit `title` als Anzeigetext, wenn er vom Dateinamen abweicht (auch beim
Anlegen). Ist die Person eine MOC-Ordnernotiz, kommt die Gebets-Notiz in deren `children`. Beim
Ersetzen bleibt ein Eintrag in den `children` der alten Person stehen (selten, von Hand entfernen).

**Tag für Personen (2026-12-05):** Einstellung `personTag` (Standard `person`, leer = aus). In der
Personenauswahl („Link person“ und Feld „Person“ beim Anlegen) stehen Notizen mit dem Tag (auch
verschachtelt, `person/familie`) oben, dann die übrigen Treffer, je Gruppe nach Titel; nur sortiert,
nicht gefiltert, damit noch nicht getaggte Personen auffindbar bleiben. Leere Suche zeigt die
getaggten Personen (Tablet ohne Tastatur). Das Plugin setzt den Tag nie selbst.

**Eigenschaften bearbeiten (abgestimmt 2026-12-05):** Eintrag „Edit prayer note …“ im Menü der
Karte (ersetzt „Link person“) öffnet ein Fenster (auf Mobile oben) mit Titel, Person, Liste, Zyklus.

- **Titel:** ganzer `title` (z. B. „Gebet: Anna“); derselbe Eintrag in `aliases` wird mit ersetzt.
  Dateiname bleibt (Links, Protokoll und MOC-Einträge unverändert).
- **Person:** Feld wie beim Anlegen; geleert → `prayer-subject` entfernt; neue Person → wie oben
  („Person nachträglich verknüpfen“, inkl. `children` der Ordnernotiz). Unverändertes Feld bleibt
  unberührt, auch bei nicht auflösbarem Link.
- **Liste:** Auswahl „Ohne Liste“, Listen der Einstellungen, dazu der aktuelle Wert, falls er dort
  fehlt (z. B. aus dem Import). „Ohne Liste“ entfernt `prayer-list`.
- **Zyklus:** Auswahl „Runde (Standard)“ (seit 2026-12-09, vorher „Standard (<Standard-Zyklus>)“), `1d`, `3d`, `1w`, `2w`, `1m`, „Eigener …“ mit
  Textfeld (Wochentage); auch beim Anlegen. „Standard“ entfernt `prayer-cycle`.
- Geschrieben werden nur geänderte Felder, zeilenweise; unsichere Form → nichts schreiben, Hinweis.

**Anzeige-Name (2026-12-05):** In Menüs, Fenstertiteln und der Übersicht steht der Titel ohne den
Text um den Namen (Vorlage aus der Einstellung, dazu die alten `Gebet: ` und `Prayer: `); in Notizen (Link in der
Tagebuch-Zeile) bleibt der volle Titel.

**Titel-Vorlage (2026-12-10):** Der Titel neuer Gebets-Notizen kommt aus der Einstellung
`prayerTitle` („Prayer note title“, Standard `Gebet: {name}`, muss `{name}` enthalten), nicht mehr
aus der Sprache der Oberfläche. Grund: Der Titel ist Inhalt der Notiz; je nach Gerätesprache
entstanden sonst „Gebet: …“ und „Prayer: …“ nebeneinander. Standard deutsch wie die Abschnitte.

**Pausieren (abgestimmt 2026-12-05):** Pausierte Notizen sind nie fällig (nicht in „Due“, nicht in
der Zahl), erscheinen in „All“ blass mit „Paused“ statt Datum; Anliegen bleiben in „Ask“/„Answered“.

- **Notiz:** `prayer-paused: true` im Frontmatter (gilt auf allen Geräten); Menü der Karte
  „Pause“/„Resume“, Schalter „Paused“ im Bearbeiten-Fenster. „Resume“ entfernt die Property.
- **Liste:** Einstellung `pausedLists` (synchronisiert); Gedrückthalten/Rechtsklick auf die
  Listen-Überschrift in „All“ → „Pause list“/„Resume list“, außerdem Schalter je Liste in den
  Einstellungen (Umbenennen behält den Zustand). Überschrift blass mit „· Paused“. Auch Listen, die
  nicht in den Einstellungen stehen (Import), lassen sich über die Überschrift pausieren.

**Listen bearbeiten (abgestimmt 2026-12-10):** Gedrückthalten/Rechtsklick auf eine
Listen-Überschrift in „Pray“ (Layout nach Listen) und „All“ öffnet das Listen-Menü
(`src/prayer/list_menu.ts`); Tippen tut nichts.

| Eintrag | Wirkung |
|---|---|
| Add to prayer lists | nur bei nicht eingestellten Listen (nur in Notizen vorhanden; Überschrift grau und kursiv): ans Ende von `prayerLists` |
| Rename list … | Fenster (mobil oben); ändert den Namen in `prayerLists`/`pausedLists` und `prayer-list` aller Notizen der Liste (zeilenweise, unsichere Form → übersprungen, gemeldet); vorher Bestätigung mit Zahl der Notizen; vorhandener Name → abgelehnt |
| Move up / Move down | Reihenfolge in `prayerLists`; Menü öffnet sich danach wieder; eine nicht eingestellte Liste (steht hinter den eingestellten) wird dabei eingestellt: „Move up“ vor die letzte, „Move down“ ans Ende |
| Pause list / Resume list | wie oben |
| Add prayer note … | „New prayer note“ mit dieser Liste vorausgewählt |

**Kartenmenü: aus der Liste nehmen, löschen (abgestimmt 2026-12-10):** „Remove from list“ (nur mit
Liste) entfernt `prayer-list` (Notiz steht dann unter „Without list“). „Delete prayer note …“ (unten,
rot) mit Rückfrage (Name, Zahl der Anliegen) verschiebt die Notiz per `fileManager.trashFile` in den
Papierkorb nach Obsidians Einstellung „Deleted files“. Links (Tagebuch, Protokoll, `children`) bleiben
unverändert; tote Links aufzuräumen ist nicht Aufgabe des Plugins.

**Verlinken (abgestimmt 2026-12-22):** Kartenmenü „Copy name“ (`title`, z. B. für `@@` in MOC Tree) und
„Copy link“ (`generateMarkdownLink` ohne Quellnotiz, also nach Obsidians Link-Einstellungen). Befehle
`copy-note-name` / `copy-note-link` für die aktive Notiz (`title`, sonst Dateiname), vor allem für
Tagebuch-Einträge: `Journal/` ist in MOC Tree nur angezeigt, `@@` findet sie nicht, daher der Link.
Rechtsklick bzw. Gedrückthalten auf den langen Titel einer Tagebuch-Notiz öffnet ein Menü mit „Copy link“
und „Copy link with long title“ (am Handy ohne Textauswahl am Titel), ebenso die Journal-Karten.
Links zu Tagebuch-Notizen immer mit vollem Pfad (Dateinamen wie `2026-12-13` gibt es auch in `devlog/`,
`worklog/`) und kurzem Anzeigetext: `[[Journal/2026/2026-12-13|2026-12-13]]`, wahlweise mit langem Titel
(`titleFormat`): `[[Journal/2026/2026-12-13|Sonntag, 13. Dezember 2026]]`; Befehl `copy-journal-link-long`.

Aus der Gebetsübersicht angelegte Gebets-Notizen („More“, Listen-Menü) werden nicht geöffnet (die Übersicht bleibt); über Befehl und Dateimenü weiterhin schon.
| Delete list … | nur aus den Einstellungen (auch `pausedLists`); mit Notizen vorher Rückfrage, die Notizen bleiben unverändert (erscheinen als nicht eingestellte Liste alphabetisch dahinter); nur für eingestellte Listen |

„Add prayer list …“ im Menü „More“ der Tab-Leiste (unter „Add request“) hängt eine Liste ans Ende.
In „All“ erscheinen eingestellte Listen ohne Notizen als Überschrift mit „No prayer notes yet“
(nicht beim Suchen, nicht in „Pray“).

**Anlegen:** Befehl „Neue Gebets-Notiz“ (`new-prayer-note`) mit Eingabefenster (auf Mobile oben):
Name (Pflicht, ergibt `title` „Gebet: <Name>“ nach der Vorlage `prayerTitle`), Person (optional, Vorschläge nach Titel und Aliassen),
Liste, Zyklus. Im Dateimenü einer Notiz „Gebets-Notiz anlegen“ mit der Notiz als Person.

### Gebetet-Protokoll

Wann eine Person zuletzt gebetet wurde, steht **nicht** im Frontmatter (jede Änderung wäre ein
Git-Konflikt-Risiko zwischen Geräten), sondern wie das Leseprotokoll von bible-annotating in einer
Datei pro Gerät: `prayer-log/<Gerät>.md` (Einstellung `prayerLogFolder`; außerhalb von `prayer/`,
damit MOC Tree die Protokolle nicht als Notizen verwaltet, entschieden 2026-12-04),
`prayer-log-schema: 1`, eine Zeile pro Gebet: `2026-12-03 [[prayer_anna]]` (Link, damit Obsidian
beim Umbenennen nachführt; kürzester eindeutiger Linktext). Ausgewertet werden alle Dateien
zusammen; unlesbare Zeilen werden übersprungen, nicht gelöscht. Gerätename nur auf dem Gerät
(`saveLocalStorage`), Vorschlag nach `Platform` (Tablet, Handy, PC).

**Fälligkeit:** noch nie gebetet → fällig. Intervall: letztes Gebet + Zyklus ≤ heute (Monate nach
Kalender, 31.1. + 1m = 28.2.). Wochentage: fällig, wenn seit dem letzten Gebet einer der Tage war
(bis einschließlich heute); Verpasstes staut sich nicht auf. Gilt seit den Runden (unten) nur
noch für Notizen mit eigenem `prayer-cycle`.

### Runden und Verblassen (abgestimmt 2026-12-09)

Ziel: kein Druck, alle zu beten, keine feste Reihenfolge, aber Orientierung, dass über die Zeit
alle drankommen. Ersetzt den Standard-Zyklus.

- **Runde je Liste:** Eine Runde endet, wenn in ihr für alle Notizen der Liste gebetet wurde; die
  nächste beginnt am Folgetag. „Ohne Liste“ ist eine eigene Runde. Kein Datum, das abläuft.
- **Nur aus dem Protokoll berechnet** (nichts Neues gespeichert, keine Sync-Konflikte): Runden
  ab dem ersten Protokolldatum der Liste der Reihe nach. Zu einer Runde ab Tag S gehören die
  Notizen, deren erstes Gebet ≤ S ist; erledigt ist eine, die ein Gebet ≥ S hat. Später
  dazugekommene Notizen ändern so keine abgeschlossenen Runden. Noch nie gebetete Notizen zählen
  nur in der laufenden Runde (offen, Runde nicht fertig), da ihr Anlagedatum unbekannt ist. Pausierte Notizen und Listen zählen nicht mit.
- **Eigener Zyklus:** Notizen mit gültigem `prayer-cycle` (z. B. `1d`, `mon, thu`) laufen nicht in
  der Runde, sondern nach ihrem Rhythmus (Fälligkeit oben). Ohne oder mit ungültigem
  `prayer-cycle` → Runde. Die Einstellung Standard-Zyklus entfällt; in den Feldern heißt die
  Auswahl „Round (default)“ / „Runde (Standard)“.
- **Tab „Open“** (DE „Offen“, ersetzt „Due“): Kacheln der in ihrer Runde noch offenen Notizen
  (und fälligen mit eigenem Zyklus), Detail, „Random next“ und Layout wie bisher; Zahl im Tab.
  Nach „Prayed“ rutscht die Kachel nach „Prayed“ (das Detail bleibt offen). Ist eine Runde fertig,
  fehlt die Liste in „Open“; ist alles fertig, Hinweis „Everyone prayed for this round – a new
  round starts tomorrow“.
- **Tab „Prayed“** (DE „Gebetet“, neu, nach „Open“): alle in ihrer Runde schon gebeteten (und
  nicht fälligen mit eigenem Zyklus), am längsten her zuerst, gleiche Kacheln und Detail; erneutes
  Beten jederzeit (neue Protokollzeile, Kachel wieder frisch). Keine Zahl im Tab.
- **Verblassen:** frisch gebetet gelb („Gottes Licht“), dann in 5 Stufen (CSS-Klassen, keine
  Inline-Styles) zu neutral, über die Dauer der letzten abgeschlossenen Runde der Liste (mindestens
  7 Tage, damit kurze Anfangsrunden aus dem alten Protokoll nicht alles sofort verblassen lassen);
  ohne abgeschlossene Runde 4 Wochen. Notizen mit eigenem Zyklus verblassen ebenso. Gelb kräftiger
  als im Detail, Rand nur wenig stärker als die Füllung, im Dark Mode etwa ein Drittel kräftiger
  (abgestimmt 2026-12-09).
- **Dauer der Runde:** dezent unter der Listen-Überschrift („Current round since 3 weeks“ /
  „Aktuelle Runde seit 3 Wochen“, geändert 2026-12-10; Tage unter 2 Wochen, Wochen unter 2 Monaten,
  sonst Monate); ist die Runde fertig „New round starts tomorrow“ / „Neue Runde startet morgen“.
  Abschaltbar (Einstellung `showRoundAge`, Standard an).
- **Ein Tab „Pray“** (DE „Beten“, geändert 2026-12-10, id `due` bleibt): ersetzt die Tabs „Open“
  und „Prayed“. Symbol des Tabs wie die Ansicht, Zahl = offene. Ein Kachel-Layout im Menü „⋯“, pro
  Gerät (`schemaVersion` 3; aus Version 2 mit einem Wert je Bereich gilt der von „Open“):
  „Without headings“: oben Bereich „Open“ (Überschrift mit Symbol und Zahl), darunter „Prayed“, je
  ein Raster, leere Bereiche mit Hinweis. „By list“: je Liste ein Raster auf gemeinsamem, neutral grauem
  Hintergrund; die erste Zelle (ohne Rahmen, Größe einer Kachel, lange Namen auf zwei Zeilen
  gekürzt mit Tooltip) trägt Überschrift und darunter die Dauer der Runde, daneben folgen
  die offenen Kacheln, die gebeteten nach etwas Abstand in einer neuen Zeile (ohne eigene
  Überschrift). Verblassende Kacheln liegen auf deckendem Grund, damit der Hintergrund nicht durchscheint.
- **Symbole:** „Open“ gestrichelter Kreis (blau), „Prayed“ Sonne (gelb). „Back“ im Detail führt
  zum Tab der Kacheln zurück; „Random next“ wählt immer aus „Open“. In „All“ zeigt der Status bei
  Runden-Notizen „Gebetet <Datum>“, bei eigenem Zyklus weiter den nächsten Termin.

### Gebetsfeuer (abgestimmt 2026-12-10)

Sichtbar sammeln, wie oft für ein Anliegen gebetet wurde: eine Flamme, die in Stufen wächst.

- **Zählung pro Anliegen, nichts Neues gespeichert:** Tage aus dem Gebetet-Protokoll der Notiz
  (mehrmals am selben Tag = einmal), ab `created` bis zum frühesten von `answered`, `archived`,
  `ask`, `deadline` und heute (danach wird nicht mehr dafür gebetet). Ohne `created` (z. B.
  Prayer-Mate-Import) zählen alle Tage bis zum Ende. Ein „Prayed“ erhöht damit alle gerade
  aktuellen Anliegen der Notiz gleichzeitig.
- **`[prayed-before:: n]`** am Anliegen (nur von Hand, das Plugin schreibt es nie): Tage aus der
  Zeit vor dem Protokoll (z. B. Prayer Mate), werden zur Zählung addiert. Nur ganze Zahlen ≥ 0,
  sonst ignoriert; Runden und Protokoll bleiben unberührt.
- **Stufen** bei 1, 3, 7, 15, 30, 60, 120 Tagen (etwa verdoppelt): Farbe von Gelb über Orange
  nach Rot und Füllung je Stufe, die höchste Stufe glüht; daneben die Zahl; bei 0 nichts. Tooltip
  „Tage gebetet: n“.
- **Größe** wächst stetig: bis 120 Tage mit der Wurzel (10 px + 2,19 px · √Tage, 1 Tag ≈ 12 px,
  30 Tage = 22 px, 120 Tage = 34 px), danach linear 0,1 px pro Tag ohne Grenze; beide Teile gehen
  glatt ineinander über (gleiche Größe und Steigung). Darf über den Rand ragen.
- **Ab 100 Tagen** zwei Flammen, um etwa zwei Drittel überlappend (dunkleres Rot, vordere voll gefüllt, hintere etwas heller), die Zahl
  hellgelb in den Flammen; beim Erreichen von 100 flackert es wie bei einer neuen Stufe.
- **Sichtbar** in der Detailansicht an jedem aktiven Anliegen (oben rechts) und im Tab „Answered“
  an jeder Karte (Erinnerung, wie viel gebetet wurde); nicht auf den Kacheln.
- **Animation** nur direkt nach „Prayed“: Flamme lodert kurz auf, bei neuer Stufe stärker. Bei
  „Reduce motion“ (`prefers-reduced-motion`) keine Animation.

### Gebetsübersicht (Ansicht)

Tab im Hauptbereich (entschieden 2026-12-04), Befehl `open-prayer-overview` und Ribbon-Symbol.

- **Tab-Leiste** (2026-12-06): kompakte Leiste „Due“ / „All“ / „Ask“ / „Answered“ (deutsch „Fällig“,
  „Alle“, „Nachfragen“, „Erhört“) mit farbigen Symbolen, Anzahl als kleine Zahl (nur wenn > 0). Auf
  Mobilgeräten nur Symbole, solange die Leiste schmal ist (unter 480 px); Gedrückthalten zeigt den Namen.
  Fünftes Symbol „⋯“ öffnet ein Menü: „New prayer note“, „Add request“, in „All“ „Expand all“ /
  „Collapse all“ (nicht beim Suchen), in „Due“ „By list“ / „Without headings“; ersetzt die Knöpfe
  über den Tabs und Karten.

- **Heute fällig:** fällige und heute schon gebetete Personen/Themen (abgehakt dargestellt), nach
  Liste gruppiert (Reihenfolge der Einstellung, dann übrige Listen, dann ohne Liste); offene
  Anliegen sichtbar. Tippen = „gebetet“ (Zeile ins Protokoll des Geräts), nochmal Tippen am selben
  Tag nimmt es zurück. Gedrückthalten bzw. Rechtsklick = Menü (Notiz öffnen; ab Teilschritt 6
  Anliegen hinzufügen, erhört abhaken). „Später erinnern“ zurückgestellt (2026-12-04).
- **Alle:** nach Listen, auch nicht fällige. Suchfeld oben (2026-12-05): filtert beim Tippen nach
  Titel, verknüpfter Person und Text offener bzw. Nachfrage-Anliegen; alle Wörter müssen vorkommen,
  Groß-/Kleinschreibung und Akzente egal; Suchtext bleibt, solange die Ansicht offen ist.
  Ebenso in „Ask“ und „Answered“ (eigener Suchtext je Tab): Anliegen-Text, Notizen darunter,
  Titel und Person; in „Answered“ sind Bereiche während der Suche aufgeklappt (nicht gespeichert).
- **Erhört:** alle `answered`-Anliegen nach Datum, mit Notiz zur Erhörung.

**Kacheln und Aufklappen (abgestimmt 2026-12-05):**

- **Heute fällig** zeigt nur die Namen als Kacheln, nach Liste gruppiert (Überschriften bleiben,
  evtl. später ohne); so viele Spalten nebeneinander, wie Platz ist (min. ca. 9 rem). Gebetete
  Kacheln gelb eingefärbt wie das Detail. Tippen = Detail in der Übersicht (kein eigener Tab, kein Fenster):
  nur die Knöpfe „Back“, „Prayed“ (Umschalten, bleibt im Detail), „Random next“ (zufällige andere
  noch offene fällige Kachel; ohne Kandidaten deaktiviert), „More“ (Kartenmenü); Tabs und Knöpfe
  „New prayer note“/„Add request“ ausgeblendet. Darunter Karte mit Überschrift (Name), Person und
  je offenem Anliegen ein eigenes Feld (Text, Deadline, Notizen; Tippen = Anliegen-Menü), dann
  Nachfrage-Hinweise. Kein Abhak-Kreis: gebetet = Karte samt Anliegen-Feldern gelb eingefärbt
  („Gottes Licht“). Gedrückthalten auf Kachel oder Detail = Kartenmenü.
- **Kacheln umschalten:** Knopf über den Kacheln „Without headings“ / „By list“: ein Raster
  (gleiche Reihenfolge) oder nach Listen; pro Gerät gespeichert (`saveLocalStorage`).
- **Ermutigungen und Eindrücke:** im Detail unter den Anliegen ein mehrzeiliges Feld mit „Save“
  (Strg/Cmd+Enter); darunter die letzten 3 Einträge (neueste zuerst). Gespeichert als eine Zeile
  `- YYYY-MM-DD Text` am Ende des Abschnitts `## Impressions` der Gebets-Notiz (fehlt er, am
  Notizende angelegt; neue Anliegen in Notizen ohne Anliegen kommen davor) und als Zeile
  `- 💡 [[prayer_anna|Gebet: Anna]] – Text` im Abschnitt `prayer` der heutigen Tagebuch-Notiz.
  Speichern zählt nicht als „gebetet“. Ungespeicherter Text bleibt beim Neuzeichnen erhalten.
- **Eindrücke weitergeben (abgestimmt 2026-12-06):** neben „Save“ ein Schalter „To pass on“
  (Standard aus, wird nach dem Speichern zurückgesetzt). Markiert: `- 2026-12-06 Text [share:: open]`;
  weitergegeben: `[share:: open]` → `[shared:: 2026-12-08]`. Inline-Felder statt Checkbox, damit
  Eindrücke nicht als Aufgaben gelten. Die Tagebuch-Zeile bleibt ohne Feld. Im Tab „Ask“ zwei
  aufklappbare Bereiche (wie in „Answered“, Zustand pro Gerät, leere ausgeblendet, beim Suchen
  aufgeklappt): „Requests to ask about“, darunter „Impressions to share“, je älteste zuerst. Dort
  nur markierte, noch nicht weitergegebene Eindrücke; sie zählen in der Zahl am Tab mit, Suche wie
  bei den Nachfragen (Text, Titel, Person). Karte: 💡, Text, Datum, Name; Tippen (Mobile)
  bzw. Gedrückthalten = Menü „Passed on“ (setzt `shared`), „Don't pass on“ (entfernt `share`),
  „Open note“. Felder werden in der Anzeige (Detail, `format.md`-Beispiele) nicht als Text gezeigt.
- **Eindruck als Sprachnotiz (abgestimmt 2026-12-09):** Knopf „Record“ (Mikrofon) links neben
  „Save“, nur wenn marked-transcript aktiv ist und seine API (Version 1) anbietet. Über die kleine API
  `app.plugins.getPlugin('marked-transcript').api.record({ on_text })` (internes `app.plugins` mit
  Rückfall: kein Knopf); erneutes Tippen beendet die Aufnahme. Während einer Aufnahme (auch von woanders gestartet) zeigt der Knopf rot „Stop“ mit pulsierendem Symbol (`on_recording_change`). Im Fenster von marked-transcript nur
  „Insert“ (kein Cursor, keine neue Notiz, keine Gedankenablage). Der Text kommt ins Eindrucksfeld
  (unter schon getippten Text), die Audiodatei bei „Save“ und „Link“ als Link (kein Embed) in
  derselben Zeile, z. B. `- 2026-12-09 Text [[Voice 2026-12-09.webm]]`, damit der Eintrag einzeilig
  bleibt. Gespeichert wird erst mit „Save“ (Text vorher prüfbar).
  Beim Aufruf gibt journal-prayer `note_path` mit, den Pfad der Notiz des Anliegens (abgestimmt
  2026-12-14); marked-transcript legt die Audiodatei dann nach seinen Ordnerregeln ab, z. B. `prayer` →
  `media/audios/prayer`. Ältere marked-transcript ignorieren das Feld (Standardordner).
- **Menü und Links der Eindrücke (abgestimmt 2026-12-09):** Tippen, Gedrückthalten oder Rechtsklick
  auf einen Eindruck im Detail öffnet ein Menü: „To pass on“ (nicht markiert) bzw. „Passed on“ und
  „Don't pass on“ (markiert), „Edit …“ (Text im Dialog; Aufzählungszeichen, Datum, Audio-Links und
  Felder bleiben), „Delete“ (mit Rückfrage), „Open note“ (an der Zeile). Edit und Delete ändern nur
  die Gebets-Notiz, die 💡-Zeile im Tagebuch bleibt. Links im Text sind anklickbar (neuer Tab);
  verlinkte Audiodateien erscheinen als Knopf ▶/⏸ und spielen direkt im Detail (eine zur Zeit,
  stoppt beim Schließen der Ansicht). Tippen auf Link oder Knopf öffnet nicht das Menü.
- **Eindrücke teilen (abgestimmt 2026-12-09):** in beiden Menüs (Detail und „Ask“) unter einem
  Trennstrich: „Share …“ (Teilen-Menü des Systems, `navigator.share`, nur wenn vorhanden),
  „WhatsApp“ (öffnet `https://wa.me/?text=…` auf Klick, das Plugin selbst greift nicht aufs Netz
  zu), „Copy text“. Nur Text: ohne Datum, Felder und Audio-Links, andere Links als ihr Anzeigetext.
  Kein automatisches „Passed on“. Mit Audio-Link zusätzlich „Share audio …“ (Datei über das
  Teilen-Menü, nur wenn `navigator.canShare` Dateien dieses Typs annimmt; in Obsidian 1.15.1 weder
  am Linux-Desktop noch auf Android, dort fehlt `navigator.share` und Capacitor hat kein
  Share-Plugin), „Open audio in default app“ (internes `app.openWithDefaultApp`, Desktop und
  Android; von der Audio-App aus teilbar), am Desktop „Show audio in system explorer“ (internes
  `app.showInFolder`; auf Android vorhanden, tut aber nichts) und „Copy audio path“ (absoluter Pfad,
  `adapter.getFullPath`), mobil stattdessen „Copy audio file name“ (Dateimanager suchen nach Namen).
  Interne APIs mit Rückfall: kein Eintrag.
- **Alle:** jede Karte aufklappbar (Person, offene Anliegen, Nachfrage-Hinweise), standardmäßig
  eingeklappt; Tippen = auf-/zuklappen, Zustand nur solange die Ansicht offen ist; bei Suche
  aufgeklappt.
- **Gebetet** außerhalb des Details über den ersten Eintrag des Kartenmenüs
  („Prayed“ / „Not prayed“), in allen Tabs.

**Anliegen und Erhörungen (abgestimmt 2026-12-04):**

- **Hinzufügen:** Menü der Karte („Heute fällig“, „Alle“) → „Anliegen hinzufügen“, oder Befehl
  `add-prayer-request` bzw. Knopf „Add request“ oben in der Übersicht: erst Auswahl der Gebets-Notiz
  (alle, nach Titel/Aliassen; die offene Gebets-Notiz oben, geändert 2026-12-05). Daneben Knopf
  „New prayer note“ (wie der Befehl `new-prayer-note`); Eingabefenster (auf Mobile oben). Neue Zeile
  `- [ ] Text [created:: <heute>]` nach dem letzten offenen Anliegen (samt Notizen), sonst vor dem
  ersten erhörten, sonst am Ende der Notiz.
- **Erhört abhaken:** im Menü der Karte ein Eintrag je offenem Anliegen („Erhört: <Text>“), dann
  Fenster mit optionaler Notiz zur Erhörung. `[ ]` → `[x]`, `[answered:: <heute>]` ans Zeilenende,
  Notiz als eingerückte Zeile `- ✅ <heute> …` unter Text und Notizen (deren Einrückung, sonst Tab).
  Geschrieben wird nur, wenn die Zeile beim Schreiben noch denselben Text hat (sonst Hinweis).
- **Zeile im Tagebuch:** an den Abschnitt `prayer` der heutigen Tagebuch-Notiz (Abschnitt/Datei bei
  Bedarf anlegen): `- ✅ Erhört: [[prayer_anna|Gebet: Anna]] – Neue Arbeitsstelle`, Link per
  `generateMarkdownLink` mit `title` als Anzeigetext; Notiz zur Erhörung eingerückt darunter. Ohne
  Abschnitt `prayer` in den Einstellungen keine Zeile.
- **Tab „Erhört“:** neueste zuerst, Anliegen ohne `answered`-Datum (von Hand abgehakt) am Ende.
  Tippen = Notiz an der Zeile öffnen; Gedrückthalten = Menü „Notiz öffnen“, „Zurücknehmen“
  (`[x]` → `[ ]`, Feld `answered` entfernt; Notiz zur Erhörung und Tagebuch-Zeile bleiben, Hinweis).
- Von Hand im Editor abgehakte Anliegen bekommen kein automatisches `answered` (evtl. später).

**Anliegen ablegen (abgestimmt 2026-12-05):** Anliegen, die nicht erhört, aber erledigt sind (zu
allgemein, überholt), werden abgelegt: `- [-] Text [created:: …] [archived:: <heute>]` (`[-]` wie
„abgebrochen“ im Tasks-Plugin, damit im Editor von „erhört“ unterscheidbar).

- **Abschließen:** Der Menüeintrag je offenem Anliegen heißt „Close: <Text>“ und öffnet das Fenster
  mit optionaler Notiz und zwei Knöpfen „Answered“ / „Archive“. Die Notiz kommt bei beiden als
  eingerückte Zeile unter das Anliegen. Nur „Answered“ schreibt die Zeile ins Tagebuch.
- **Tab „Answered“** bleibt, mit zwei aufklappbaren Bereichen: oben erhörte, unten abgelegte, jeweils
  neueste zuerst (ohne Datum am Ende). Auf- und Zuklappen gilt pro Gerät (`saveLocalStorage`).
- **Wechseln:** Menü der Karte „Mark as archived“ bzw. „Mark as answered“ (neben „Take back“):
  `[x]` ↔ `[-]`, `answered` ↔ `archived`, Datum bleibt (ohne Datum: heute). Notizen und eine schon
  geschriebene Tagebuch-Zeile bleiben; beim Wechsel nach „erhört“ keine neue Tagebuch-Zeile.
- **Zurücknehmen** entfernt `answered` und `archived`.
- Von Hand gesetztes `[-]` ohne Datum gilt als abgelegt. Der Prayer-Mate-Import bleibt bei `[x]`
  (Prayer Mate kennt nur „archiviert“); umstellen per Wechseln.
- ~~Später evtl. wie Prayer Mate „n Personen pro Tag“~~ – ersetzt durch Runden (2026-12-09).

**Nachfragen (abgestimmt 2026-12-05):** Anliegen, deren Termin vorbei ist: nicht mehr im aktiven
Gebet, aber beim nächsten Mal nachfragen, wie es ausgegangen ist.

- **Format:** `- [?] Text [created:: …] [ask:: <Datum des Verschiebens>]`.
- **Deadline:** optionales Feld `[deadline:: YYYY-MM-DD]` an offenen Anliegen. Am Tag selbst noch im
  Gebet, ab dem Folgetag gilt das Anliegen als „Nachfragen“ – nur in der Anzeige, das Plugin schreibt
  dafür nichts (keine Hintergrund-Schreibvorgänge, keine Sync-Konflikte). Auf den Karten blass
  „bis <Datum>“ hinter dem Anliegen.
- **Menü der Karte:** Eintrag je offenem Anliegen „<Text> …“ öffnet ein zweites Menü an derselben
  Stelle: „Edit …“, „Add update …“, „Ask later“ (nur offene, schreibt sofort), „Answered …“ /
  „Archive …“ (Fenster mit optionaler Notiz; ersetzt das Fenster mit zwei Knöpfen); Symbole farbig.
  Die Deadline wird in „Edit …“ gesetzt oder entfernt (kein eigener Eintrag mehr, 2026-12-06). Das
  Kartenmenü bleibt dahinter offen (sofort neu geöffnet) und schließt erst, wenn im Anliegen-Menü
  etwas gewählt wird; es ist immer nur ein Anliegen-Menü offen (Muster bible-annotating).
- **Anlegen:** Fenster „Add request“ mit optionalem Datumsfeld für die Deadline.
- **Tab „Ask“** (DE „Nachfragen“), Reihenfolge Due · All · Ask · Answered, Zahl im Tab. Älteste
  zuerst (nach `ask` bzw. abgelaufener Deadline). Karte: Text, Person/Thema, Datum. Tippen = Notiz
  an der Zeile; Gedrückthalten = „Open note“, „Answered …“, „Archive …“ (Ausgang als Notiz),
  „Back to active“ (`[?]` → `[ ]` ohne `ask`; abgelaufene Deadline wird entfernt).
- **Hinweis im Tab „All“** (nicht in „Due“): blasse Zeile „Ask: <Text>“ je Anliegen zum Nachfragen.
- Abschließen entfernt `ask`; Zurücknehmen aus „Answered“ entfernt `answered`/`archived`/`ask`.

**Anliegen bearbeiten und mehrzeilig (abgestimmt 2026-12-06):**

- **Text und Notizen:** Alle eingerückten Zeilen unter der Aufgabe (mit oder ohne `- `, auch
  verschachtelt) gehören zum Text des Anliegens, bis zur ersten Zeile mit Kennzeichen. Notizen
  schreibt nur das Plugin, als eingerückte Zeile mit Emoji und Datum: `- 🔄 YYYY-MM-DD` Update,
  `- ✅ YYYY-MM-DD` Notiz zur Erhörung, `- 🗃️ YYYY-MM-DD` Grund beim Ablegen; ab der ersten
  gekennzeichneten Zeile ist alles Notiz. Emoji statt Tag: keine Einträge in Obsidians Tag-Liste,
  passt zu den Tagebuch-Zeilen. Grund: Die weiteren Zeilen der Prayer-Mate-Cards sind Teil des
  Anliegens (oft Aufzählungen), keine Notizen; so passt der Import ohne Umstellung. Ältere,
  ungekennzeichnete Abschluss-Notizen gelten jetzt als Text (nicht automatisch unterscheidbar
  vom Import; bei Bedarf von Hand kennzeichnen).
- **Anzeige:** erste Zeile wie bisher, weitere Zeilen darunter (Listenpunkte mit •, Verschachtelung
  eingerückt); Menüs und Fenstertitel nur die erste Zeile. Tagebuch-Zeilen nennen die erste Zeile.
- **Mehrzeilig anlegen:** „Add request“ hat ein mehrzeiliges Feld (Strg/Cmd+Enter = Hinzufügen);
  weitere Zeilen mit Tab eingerückt, relative Einrückung bleibt.
- **Listen im Textfeld** („Add request“, „Edit …“): Listenpunkte erscheinen als `• ` (gespeichert
  als `- `). Enter in einem Punkt beginnt einen neuen, Enter in einem leeren Punkt rückt aus bzw.
  beendet die Liste; Knöpfe „List on/off“, „Indent“, „Outdent“ über dem Feld (Tablet ohne
  Tab-Taste), am PC auch Tab/Shift+Tab. Die erste Zeile (Aufgabe) wird nie Listenpunkt.
- **Bearbeiten:** „Edit …“ im Anliegen-Menü (offene Anliegen) und im Tab „Ask“: Fenster mit Text und
  Deadline. Geändert werden nur Zeilen, die sich ändern (Felder wandern bei geändertem Text ans
  Zeilenende).
- **Update:** eigener Eintrag „Add update …“ daneben (Fenster mit mehrzeiligem Feld). Update als
  `- 🔄 YYYY-MM-DD Text` unter die vorhandenen Notizen (weitere Zeilen eingerückt) und als Zeile
  `- 🔄 [[prayer_anna|Gebet: Anna]] – <erste Zeile des Anliegens>: <Update>` im Abschnitt `prayer`
  des heutigen Tagebuchs.
- **Abschluss-Notiz nachträglich (2026-12-07):** Eintrag „Add closing note …“ im Menü des Tabs
  „Answered“: `- ✅`/`- 🗃️ YYYY-MM-DD Text` (Kennzeichen nach Zustand) unter die vorhandenen Notizen,
  weitere Notizen dieser Art möglich; keine Tagebuch-Zeile.

## Diarium-Import

- Export aus Diarium als **JSON**, eine Datei pro Eintrag, Anhänge als eigene Dateien.
- Einmaliges Python-Skript (`tools/diarium_import.py`, mit Tests), kein Befehl im Plugin.
- **Probe-Export (2026-12-03, abgestimmt 2026-12-04):** JSON-Liste mit einem Objekt `date`
  (lokal, ohne Zeitzone, z. B. `2025-12-11T07:25:06.1323482`), `heading`, `html`, `tags`, `people`,
  `tracker`, `attachments` (Pfade `media/<Eintrag>/<Datei>`, JPG und M4A). HTML nur `p`, `ul/li`,
  `strong`, `u`, `span style="color…"`, `a`; leere `<p></p>` als Absatztrenner.
- Ziel: `Journal/<Jahr>/<Datum>.md`. Frontmatter `journal-schema: 1` und `journal-source: diarium`
  (bereits importierte Notizen erkennen, nichts überschreiben).
- **Datum:** Einträge vor 03:00 Uhr gehören zum Vortag (Konstante im Skript), aber nur, wenn dort
  noch kein anderer Eintrag liegt (geändert 2026-12-04); sonst bleibt ihr Kalendertag. Frühe
  Einträge werden in zeitlicher Reihenfolge zugeordnet.
- **Abschnitte:** Ein Absatz, der nur aus fettem oder unterstrichenem Text besteht (Doppelpunkt
  am Ende optional, Groß-/Kleinschreibung egal), ist eine Vorlagen-Überschrift, wenn er in der
  Zuordnung steht (Tabelle als Konstante im Skript, erweiterbar). Unbekannte fette Absätze bleiben
  Inhalt. Neuere Vorlagen (ab 2026-04) sind nicht fett: Ein Absatz ohne Formatierung gilt nur als
  Überschrift, wenn er genau aus einem bekannten Namen **mit** Doppelpunkt besteht („Traum:“),
  sonst bleibt er Inhalt (ergänzt 2026-12-07). Text vor der ersten erkannten Überschrift und Einträge ohne Überschriften kommen nach
  „Gedanken“.

  | Diarium-Überschrift | Abschnitt | Überschrift als fette Zeile behalten |
  |---|---|---|
  | Traum, Träume | Traum | nein |
  | Gedanken | Gedanken | nein |
  | Gedanken im Gebet, Gedanken beim Gebet | Gebet | ja |
  | Losung, Bibellesplan, Leseplan, Reflexion der Lesung, Gedanken beim Bibellesen | Bibel | ja |
  | Tagesgeschehen, Tagesgeschen (Tippfehler alter Vorlage) | Tagesrückblick | ja |
  | Danke Gott | Tagesrückblick | ja |
  | Gott | Gebet | ja |

  Die fette Zeile bleibt dort, wo mehrere Vorlagen in einen Abschnitt fallen oder die Überschrift
  mehr sagt als der Abschnittsname. Eine Überschrift ohne Inhalt darunter entfällt, ebenso ein
  dadurch leerer Abschnitt (2026-12-05). Unsichtbare Steuerzeichen (Bidi, U+200B, BOM) werden
  entfernt, ZWJ bleibt (Emoji).
- `heading` (nur `neue` oder leer), `tags`, `people`, `tracker` (immer leer) entfallen.
- Formatierung: Listen und fett/unterstrichen als Markdown, Links als Markdown-Links, Farbe
  (`span`) entfällt, Entities dekodiert.
- Anhänge nach `media/diary/<Datum>_<Dateiname>` (wie im echten Vault; dort über Google Drive, nicht Git),
  eingebettet per `![[…]]`: Bilder am Ende von „Gedanken“, Sprachnachrichten am Ende von „Tagesrückblick“.
- Mehrere Einträge am selben Tag (im Probe-Export keine): in eine
  Datei, abschnittsweise nach Uhrzeit zusammengeführt; jeder Beitrag beginnt mit der Uhrzeit
  kursiv (`*07:25*`). Gleichnamige Anhänge eines Tages bekommen ein Suffix (`_2`).

## Prayer-Mate-Import

Abgestimmt 2026-12-05. Einmaliges Python-Skript `tools/prayermate_import.py` (mit Tests), wie der
Diarium-Import: Trockenlauf mit Bericht, schreiben erst mit `--write`, Einstellungen aus `data.json`.

- **Backup:** eine JSON-Datei mit `Categories` (Listen) → `subjects` (Person/Thema, `lastPrayed`)
  → `cards` (Anliegen: `text`, `createdDate`, `archived`, `archivedDate`), dazu `Feeds` und
  `Metadata`. Zeitstempel in UTC, Datum wird nach Europe/Berlin umgerechnet.
- **Subject → Gebets-Notiz** in `prayerFolder`, Dateiname nach den Regeln oben, `title`/`aliases`
  „Gebet: <Name>“ (Leerzeichen am Rand entfernt), `prayer-list` = Kategoriename unverändert
  (`prayerLists` in den Einstellungen von Hand auf die Reihenfolge aus Prayer Mate setzen),
  `prayer-source: prayer-mate` (bereits importierte Notizen erkennen, fremde nie überschreiben).
  `prayer-cycle` entfällt (Standard-Zyklus), außer `priorityLevel` ≥ 10000 („immer dran“) → `1d`.
- **Gleiche Namen** (mehrere „Marta“): Dateiname mit Suffix (`prayer_marta_2`), Titel mit Liste
  („Gebet: Marta (Hauskreis)“). Vom Nutzer angelegte Dateien gleichen Namens bekommen ebenfalls
  ein Suffix statt überschrieben zu werden. Reihenfolge fest (Kategorie, dann Subject nach
  `ordering`), damit ein zweiter Lauf dieselben Dateien trifft.
- **Card → Anliegen:** erste Zeile `- [ ] Text [created:: <Datum>]`, weitere Zeilen eingerückt
  (`\t- …`, führendes `- ` entfernt, Leerzeilen entfallen); sie gelten als Text des Anliegens. Archivierte Cards
  → `[x]` mit `[answered:: <archivedDate>]`. Offene zuerst (nach `createdDate`), dann archivierte
  (nach `archivedDate`).
- **Gebetstexte:** In den Kategorien „Biblical Prayers“ und „Meine Beziehung zu Gott“ (Konstante im
  Skript) sind Cards Gebetstexte, keine Anliegen: als normaler Text in die Notiz (Absätze durch
  Leerzeile getrennt). Cards aus Prayer Packs (`prayerPackID`) entfallen; Subjects, die dadurch
  leer bleiben, ebenso.
- **Zuletzt gebetet:** `lastPrayed` jedes importierten Subjects als Zeile in
  `prayerLogFolder/prayer-mate.md` (eigenes Protokoll wie ein Gerät, wird nur vom Import geschrieben).
- Entfallen: `Feeds`, `Metadata`, Inbox/Archive-Kategorie, leere Kategorien, `seenCount`,
  `ordering`, `stackGroup`, `threadId`, `labels`, `eventReminder`, `isMarkdown`,
  `schedulingTimestamp`. Personen-Notizen werden nicht verknüpft (Namen passen selten genau),
  `prayer-subject` von Hand nachtragen. `prayerMocNote` wird nicht befüllt (Bericht weist darauf hin).

## Einstellungen

| Einstellung | Standard |
|---|---|
| `journalFolder` | `Journal` |
| Abschnitte (ID, Überschrift, Hinweistext) | siehe Tabelle oben |
| `prayerFolder` | `prayer` |
| `prayerMocNote` | leer |
| `personTag` | `person` |
| Gebets-Listen (Reihenfolge) | Familie, Freunde, Gemeinde, Mission |
| ~~Standard-Zyklus~~ (entfällt mit den Runden, 2026-12-09) | – |
| `showRoundAge` (Dauer der Runde in „Open“) | an |
| `prayerLogFolder` | `prayer-log` |
| Gerätename fürs Gebetet-Protokoll | gerätespezifisch (`saveLocalStorage`) |
| `dateFormat` (Datumsformat, moment.js-Syntax wie bei „Daily notes“, Live-Vorschau) – gilt für alle kurzen Daten in Listen, Karten, Knöpfen und Meldungen; die Überschrift der Tagesansicht bleibt lang (abgestimmt 2026-12-07) | `dd DD.MM.YY` → „Mo 03.12.26“ |
| `journalNoteStyle` (Stil der Tagebuch-Notizen: `default`, `parchment`) – Klasse `journal-prayer-style-<stil>` am Fenster, auch an Journal-Übersicht und Tagesansicht; jede Tagebuch-Notiz trägt außerdem immer `journal-prayer-note` für eigene CSS-Snippets (2026-12-07) | `default` |
| `linkedDayLogs` (Bezeichnung, Ordner) | leer |
| `aiFolder` | `.ai-context` |
| `aiFormatFile` | aus |

**Standardwerte nach Sprache (abgestimmt 2026-12-23):** Abschnitte (Überschrift, Hinweis),
Gebets-Listen, `prayerTitle`, `titleFormat` und `dateFormat` richten sich nach der Sprache von
Obsidian: Deutsch bei `de`, sonst Englisch (wie die UI-Texte). IDs und Ordner bleiben gleich.
Beim ersten Start (keine `data.json`) werden die Standardwerte sofort gespeichert, damit ein
späterer Sprachwechsel die Überschriften nicht ändert (sonst fände das Plugin die Abschnitte in
vorhandenen Notizen nicht mehr); fehlt einzelnes Feld, gilt der Standard der aktuellen Sprache.

| Einstellung | Deutsch | Englisch |
|---|---|---|
| `dream` | Traum – Was hast du geträumt? | Dream – What did you dream? |
| `thoughts` | Gedanken – Was beschäftigt dich? | Thoughts – What is on your mind? |
| `prayer` | Gebet – Erhörungen, Eindrücke beim Beten | Prayer – Answered prayers, impressions while praying |
| `bible` | Bibel – Verse, die dich angesprochen haben | Bible – Verses that spoke to you |
| `evening` | Tagesrückblick – Wie war dein Tag? Wofür bist du dankbar? | Review of the day – How was your day? What are you thankful for? |
| Gebets-Listen | Familie, Freunde, Gemeinde, Mission | Family, Friends, Church, Mission |
| `prayerTitle` | `Gebet: {name}` | `Prayer: {name}` |
| `titleFormat` | `dddd, D. MMMM YYYY` | `dddd, MMMM D, YYYY` |
| `dateFormat` | `dd DD.MM.YY` → „Mo 03.12.26“ | `dd YYYY-MM-DD` → „Mo 2026-12-03“ |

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
   - 5a reine Funktionen mit Tests (Protokollzeilen, Fälligkeit, Gruppieren); 5b Protokoll-Speicher
     und Gerätename; 5c Ansicht mit Tippen/Gedrückthalten.
6. Gebet c: Anliegen hinzufügen und erhört abhaken, Übersicht „Erhört“, Zeile im Tagebuch.
   - 6a reine Funktionen mit Tests (Einfügeposition, abhaken, zurücknehmen, Tagebuch-Zeile);
     6b Anliegen hinzufügen (Fenster, Menü, Befehl); 6c erhört abhaken mit Tagebuch-Zeile;
     6d Tab „Erhört“ mit Zurücknehmen.
7. Diarium-Import (Python, `tools/`, siehe „Diarium-Import“).
   - 7a HTML → Markdown und Abschnitte erkennen (reine Funktionen, pytest mit erfundenen Beispielen,
     keine echten Einträge); 7b Datum (03:00-Regel), Zusammenführen pro Tag, Anhänge;
     7c Schreiben in den Vault (Trockenlauf mit Bericht, vorhandene Notizen ohne
     `journal-source: diarium` nie überschreiben); 7d Probelauf im Test-Vault, `git diff` prüfen.
8. Formatbeschreibung `.ai-context/journal-prayer/format.md` (abgestimmt 2026-12-04, Muster
   drum-notes): Englisch; feste Beschreibung der Formate plus aktuelle Einstellungen (Ordner,
   Abschnitte, Gebets-Listen, Standard-Zyklus), kein Stand aus dem Vault. Einstellungen `aiFolder`
   und `aiFormatFile` (Standard aus), Befehl `write-ai-format-file` schreibt sofort. Geschrieben
   5 s nach Start bzw. Änderung der Einstellungen über `vault.adapter`, nur bei geändertem Inhalt.
   Sprachabhängige Beschriftungen (`Gelesen`/`Read`, `Erhört`/`Answered`) werden beide genannt,
   damit die Datei nicht je Gerätesprache wechselt.
   - 8a reine Funktion `render_format` (`src/ai/format.ts`) mit Tests, Beispiele gegen die Parser
     geprüft; 8b Schreiber, Einstellungen, Befehl, i18n.
9. Später: Kalender/Übersicht, API in marked-transcript für die Abend-Sprachnachricht.
10. Prayer-Mate-Import (Python, `tools/`, siehe „Prayer-Mate-Import“).
    - 10a Backup lesen und Notiz-/Protokolltext bauen (reine Funktionen, pytest mit erfundenen
      Beispielen); 10b Schreiben in den Vault (Trockenlauf, Bericht, Suffixe); 10c Probelauf im
      Test-Vault, `git diff` prüfen.
11. Person nachträglich verknüpfen (siehe „Person nachträglich verknüpfen“): Suche als Funktion aus
    `note_suggest.ts`, Auswahlfenster, Menüeintrag, i18n.
12. Tag für Personen: reine Such-/Sortierfunktion `note_search.ts` mit Tests, Einstellung `personTag`.
13. Anliegen ablegen (siehe „Anliegen ablegen“).
    - 13a reine Funktionen mit Tests (Zustand beim Lesen, ablegen, wechseln, zurücknehmen);
      13b Fenster mit zwei Knöpfen, Tab „Answered“ mit zwei Bereichen, Wechseln, `format.md`, i18n.
14. Nachfragen und Deadline (siehe „Nachfragen“).
    - 14a reine Funktionen mit Tests (`[?]`, `ask`, `deadline`, zum Nachfragen fällig, verschieben,
      Deadline setzen/entfernen, zurück ins Gebet); 14b zweites Menü, Fenster (Notiz, Datum),
      Datumsfeld beim Anlegen; 14c Tab „Ask“, Hinweis in „All“, Deadline auf Karten, `format.md`.

16. Journal-Übersicht (siehe „Journal-Übersicht“).
    - 16a reine Funktionen mit Tests: Eintrag zerlegen (Abschnitte, Vorschau, Anhänge), Suche mit
      Filtern und Ausschnitt; 16b Index im Vault (lazy, Cache, Vault-Events); 16c Ansicht mit
      Timeline und Search, Befehl, Ribbon, i18n; 16d Calendar und „An diesem Tag“.
    - 16e Knopf „+“ (Today, Yesterday, Choose date …) und Befehl `open-day`; 16f Zeitraum „Custom …“
      in der Search (reine Funktionen mit Tests).
18. Runden und Verblassen (siehe „Runden und Verblassen“).
    - 18a reine Funktionen mit Tests (`src/prayer/rounds.ts`: Runde je Liste aus Protokolldaten,
      Dauer der letzten Runde, Verblassen-Stufe); 18b Datenmodell (`Subject` mit Runde/Zyklus,
      Einstellung Standard-Zyklus entfernen mit Migration, Feld „Round (default)“, `format.md`);
      18c Tabs „Open“ und „Prayed“ (Kacheln, Sortierung, Verblassen, Hinweis, Dauer der Runde,
      i18n); 18d Test auf Tablet und Handy.
20. Gebetsfeuer (siehe „Gebetsfeuer“).
    - 20a reine Funktionen mit Tests (`src/prayer/prayer_fire.ts`: Tage je Anliegen, Stufe);
      20b Anzeige in Detail und „Answered“, Animation nach „Prayed“, i18n.
21. Audio der Eindrücke nach Ordnerregeln: `note_path` an `record` übergeben (nach marked-transcript 8b),
    `MarkedTranscriptApi` in `src/shared/marked_transcript.ts` ergänzen.
22. Verknüpfte Tages-Logs (siehe dort), nachdem das Worklog-Skript Dateien schreibt.
    - 22a reine Funktion mit Tests (Pfad je Log und Tag); 22b Einstellung, Anzeige, i18n.
23. Suche verbessert (siehe „Journal-Übersicht → Search“, 2026-12-22).
    - 23a `src/shared/text_search.ts` aus moc-tree (`word_fold`, `word_term`, `term_positions`,
      `near_window`, `text_hits`) mit Tests; 23b `search_entries` mit Kurzwort- und Nähe-Regel je
      Abschnitt, Rückfall, Ausschnitt an der nahen Stelle (`Snippet.part`), verteilte Einträge als
      ähnliche; 23c Sprung: `entry_parts` (Zeilenbereiche), `src/journal/text_hit.ts` (Rohdatei →
      Zeile/Spalte) mit Tests, Öffnen aus Karte und Menü; 23d Test Desktop und Handy.
24. Events (siehe „Events“, abgestimmt 2026-12-22).
    - 24a reine Funktionen mit Tests (`src/journal/events.ts`: Frontmatter lesen, Events eines Tages,
      Tage eines Events, „Tag n/m“), Einstellung `eventFolder`; 24b Event-Index (`metadataCache`,
      entprellt); 24c Anzeige in Tagebuch-Notiz und Tagesansicht; 24d Einträge in der Event-Notiz;
      24e Befehl `new-event` und „New event …“; 24f Calendar; 24g `format.md`, i18n; Test Desktop,
      Tablet, Handy.
25. Standardwerte nach Sprache (siehe „Einstellungen“, abgestimmt 2026-12-23), vor 0.1.0.
    - 25a reine Funktionen mit Tests: `default_settings(lang)`, `parse_settings(raw, lang)`
      (`de` → Deutsch, sonst Englisch; gespeicherte Werte bleiben bei anderer Sprache).
    - 25b `load_settings` speichert beim ersten Start; Einstellungsseite zeigt die Standardwerte der
      Sprache; README, `format.md`. Test im leeren Vault mit Obsidian auf Englisch.

## Offen

- keine

