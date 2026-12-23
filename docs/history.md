# Verlauf

_Archiv: abgeschlossene Schritte und ältere Notizen, wörtlich aus `progress.md` verschoben. Wird nur ergänzt und nicht zu Beginn jeder Sitzung gelesen, sondern bei Bedarf durchsucht. Aktueller Stand: `docs/progress.md`._

## Abgeschlossene Schritte

## Ältere Sitzungsnotizen

- 2026-12-04: Diarium-Export ausgewertet, Import im Konzept festgelegt (Zuordnung auch älterer Vorlagen-Überschriften). Doppelpunkt steht im Export oft außerhalb des Fettdrucks (`**Gedanken**:`).

- 2026-12-04: Teilschritt 6 abgestimmt (Konzept, Abschnitt „Anliegen und Erhörungen“) und umgesetzt; Build, Lint, 117 Tests ohne Meldungen. Desktop getestet.

- 2026-12-05: Diarium-Import im echten Vault (Gesamtexport). Neue Notizen dort inzwischen committet.

- 2026-12-04: Teilschritt 8 umgesetzt (Muster drum-notes); Build, Lint, 122 Tests ohne Meldungen. Desktop getestet.

- 2026-12-05: Prayer-Mate-Backup ausgewertet, Import abgestimmt und gebaut (63 pytest grün). Backup liegt nur lokal (persönliche Daten, nicht ins Repo).

- 2026-12-06: Anliegen bearbeiten, Updates, mehrzeilige Anliegen abgestimmt und umgesetzt. Erkenntnis: Die eingerückten Zeilen des Prayer-Mate-Imports sind Anliegen-Text, keine Notizen; deshalb Notizen mit Emoji-Kennzeichen. Ältere Abschluss-Notizen ohne Emoji gelten jetzt als Text (bei Bedarf von Hand kennzeichnen). Build, Lint, 178 Tests ohne Meldungen. Desktop getestet.

- 2026-12-07: Fehler im Diarium-Import (nicht fette Vorlagen) behoben, „Abend“ → „Tagesrückblick“. Tablet: erst Plugin aktualisieren, dann synchronisieren.

- 2026-12-04: Gedanken mit Uhrzeit verworfen bzw. zurückgestellt; Bibellese nur als `b:`-Link plus Link zur Lese-Notiz des Plans (Konzept). Build, Lint, 40 Tests ohne Meldungen; Bibellese am Desktop getestet. Gebet: Ordner `prayer/`, Dateien `prayer_<name>.md`, Wochentage `mon, thu` (Konzept). Protokoll in `prayer-log/<Gerät>.md`, Übersicht als Tab. 104 Tests.

- 2026-12-10: Echter Vault geprüft: nur „Meine Anliegen“ hat einen eigenen Zyklus (`1d`), alles andere Runden; eine Liste pausiert. Eine Gebets-Notiz „Prayer: …“ (auf Englisch angelegt) → „Gebet: …“, Anlass für die Titel-Einstellung.

- 2026-12-10: Gebetskacheln heben sich stärker ab (Rand, Schatten, auf Listen-Hintergrund `--background-primary`), Abstand 6 px. Detailansicht: gleiches Gelb wie die Kachel nach dem Beten (gemeinsame Variablen `--journal-prayer-prayed-fill`/`-border`), Karte und Anliegen mit Rand und Schatten wie die Kacheln. Desktop getestet.
