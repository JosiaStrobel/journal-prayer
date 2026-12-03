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
  - [ ] Test auf dem Tablet

## Bekannte Probleme

- keine

## Offen

- In `PluginDev/.stignore` eingetragen, auf dem Tablet ebenso nachtragen.
- Probe-Export aus Diarium (JSON, Anhänge als Dateien) für den Import.

## Nächster Schritt

Teilschritt 1 auf dem Tablet testen. Danach Teilschritt 2 (Gedanken mit Uhrzeit).
