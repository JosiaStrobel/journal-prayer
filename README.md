# Journal and Prayer

Daily journal with sections, calendar and search, plus prayer lists with rounds and answered prayers. Everything is stored as plain Markdown notes in your vault.

Works on desktop and mobile, touch and pen friendly. Tested on Linux and Android; iOS, iPadOS, macOS and Windows should work but are untested. Bug reports and feature requests are always welcome: please open an [issue](https://github.com/JosiaStrobel/journal-prayer/issues).

![Journal note with the section bar, its event and a linked day log under the title, a hint under an empty section and an answered prayer](docs/images/journal-note.png)

<img src="docs/images/prayer-phone.png" height="400" alt="Prayer overview on a phone: name tiles grouped by list, prayed ones glowing yellow">
<img src="docs/images/prayer-detail.png" height="400" alt="Details of a prayer note on a phone: requests with prayer fire, Prayed button, encouragements and impressions">

## Features

### Journal

- **One note per day** (`Journal/<year>/<date>.md`) with sections as `##` headings: Dream, Thoughts, Prayer, Bible, Review of the day. Sections, their order and their hints are set in the settings.
- **Section bar** at the top of every journal note (on phones as floating buttons): insert a section, jump to the previous or next entry, open the journal overview. Empty sections show a hint and disappear again if you leave them empty.
- **Journal overview** with three tabs: **Timeline** (cards with a short preview and attachment icons), **Calendar** (months and a year overview; optional "On this day" from earlier years) and **Search**.
- **Search** across all entries: filter by section and period, phrases in quotes, words found across punctuation and line breaks, words close together ranked first, optional similar entries. Clicking a hit opens the note at that place.
- **Events** such as a holiday or a retreat: a note with `event-start` and `event-end` groups the journal days. The days show the event under the title, the event note lists its journal entries, and the calendar marks it.
- **Linked day logs:** logs written by other tools (for example a work log in `<folder>/<year>/<date>.md`) are linked under the title of the journal note of the same day, with navigation between them.
- **Display:** long title with weekday instead of the file name, hidden properties, optional parchment style.

![Journal calendar on a phone: days with entries highlighted, events underlined](docs/images/journal-calendar.png)

### Prayer

- **One prayer note per person or topic** with requests as task lines (`- [ ] …`), optionally linked to the note of the person. Notes belong to prayer lists (for example family, friends, church).
- **Rounds instead of a fixed plan:** in each list, everyone comes up once per round, in any order. A note can have its own cycle instead (`1d`, `2w`, `1m`, `mon, thu`). Lists and single notes can be paused.
- **Prayer overview** with four tabs:
  - **Pray:** name tiles of everyone open in the current round. Tap a tile for the details, then "Prayed" or "Random next". Prayed tiles glow yellow and fade over the round.
  - **All:** every prayer note by list, with search.
  - **Ask:** requests you want to ask about (also after their deadline) and impressions to pass on.
  - **Answered:** answered and archived requests, with your notes on the answer.
- **Prayer fire:** a small flame at each request grows with the number of days you prayed for it.
- **Answered prayers** are also written into the journal entry of that day.
- **Updates and impressions:** add updates to a request; write down encouragements or impressions while praying, mark them "To pass on", share them (WhatsApp, copy text, system share where available).
- **Prayer log** per device (append-only), so syncing several devices does not cause conflicts.

## Network use and privacy

The plugin works offline. It reads and writes only notes in your vault: journal notes, event notes, prayer notes and the prayer logs.

- **No network access** and no telemetry. The only exception is the menu item "WhatsApp" when sharing an impression: it opens a `https://wa.me/?text=…` link with the text of the impression, and only when you choose it.
- **Clipboard:** only written when you choose "Copy text", "Copy name", "Copy link" or a similar menu item or command; never read.
- **Vault access:** the plugin lists the Markdown files of the vault (paths only) to find its own notes; it reads only the ones it needs. To build the journal overview, the plugin reads the journal folder. For the bible reading button it looks for reading logs and reading plans by their frontmatter (`reading-log-schema`, `reading-plan-schema`). For linking a person it lists notes as suggestions.
- **Device name:** stored only on the device (not in `data.json`) and used as the file name of that device's prayer log.
- **Optional:** with the setting "Format description for AI" the plugin writes a description of its note formats to `.ai-context/journal-prayer/format.md` (no personal content).

## Getting started

1. Install and enable the plugin.
2. Open **Settings → Journal and Prayer** and check the folders, the journal sections and the prayer lists. The defaults follow the language of Obsidian (German or English) and are saved on the first start; rename them as you like.
3. Run **Today's journal entry** from the command palette (or open the journal overview from the ribbon and press "+"), pick a section in the bar and start writing.
4. Run **New prayer note**, enter a name, optionally a person and a list, then add requests with **Add prayer request**.
5. Open the **prayer overview** from the ribbon, tap a name tile and press "Prayed".

## Note format

A prayer note looks like this (fields can also be edited by hand):

```markdown
---
title: "Prayer: Anna"
prayer-schema: 1
prayer-subject: "[[Anna Example]]"
prayer-list: Family
---
- [ ] Exam in February [created:: 2026-12-03] [deadline:: 2027-02-15]
	- 🔄 2026-12-06 Started studying with a friend
- [?] Talk with the doctor [created:: 2026-11-20] [ask:: 2026-12-02]
- [x] New job [created:: 2026-10-01] [answered:: 2026-12-03]
	- ✅ 2026-12-03 Starts on 1 January

## Impressions

- 2026-12-06 Be brave in the new job [share:: open]
```

| Line | Meaning |
|---|---|
| `- [ ]` | open request |
| `- [?]` | no longer prayed for, ask how it turned out |
| `- [x]` | answered |
| `- [-]` | archived (outdated, too general) |

The plugin changes only the lines concerned; other properties (also those of other plugins) and your own text stay untouched.

## Commands

| Command | Description |
|---|---|
| Today's journal entry | Open today's journal note, or the day view if there is no entry yet |
| Open journal entry for date … | Pick a date |
| New event | Create an event note (from, to) |
| Open journal overview | Timeline, calendar and search |
| Open prayer overview | Pray, All, Ask, Answered |
| New prayer note | Create a prayer note for a person or topic |
| Add prayer request | Pick a prayer note and add a request |
| Copy name of current note | Copy the title |
| Copy link to current note | Copy a link with the title as display text |
| Copy link to current journal entry with long title | Link with the long title (weekday and date) |
| Write AI format file | Write the format description now |

## Settings

- **General:** date format for short dates, "On this day", hidden properties, title and style of journal notes.
- **Journal:** journal folder, event folder, sections (heading, hint, order).
- **Linked day logs:** label and folder of each log.
- **Prayer:** prayer folder, prayer lists (order, pause), round age, title template, person tag, optional MOC Tree folder note for new prayer notes.
- **Prayer log:** folder and name of this device.
- **AI tools:** AI folder and format description.

## Working with other plugins

All of these are optional; without them everything else works.

- **Marked Transcript:** "Record" buttons in the journal and for impressions record a voice note and insert the transcript.
- **Bible reading:** the button "Bible reading" adds today's passages and reading plans from the reading logs of a bible plugin that writes `reading-log-schema` notes.
- **MOC Tree:** new prayer notes can be added to the children of a folder note, and to the person note if it is one.

## Import tools

The folder `tools/` contains one-time Python scripts (not part of the plugin) to import a JSON export of the Android app Diarium into journal notes and a backup of Prayer Mate into prayer notes. Both run as a dry run by default and print a report; `--write` writes the files. See the header of each script.

## Development

```bash
npm install
npm run dev     # watch build
npm run build   # production build with type check
npm run lint
npm test
```

## License

[0BSD](LICENSE).
