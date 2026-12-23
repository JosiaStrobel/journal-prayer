/**
 * Format description of Journal and Prayer for AI tools (pure, written to the AI folder). Static
 * except for folders, sections and prayer lists, which follow the settings.
 */
import { JOURNAL_SCHEMA_VERSION } from '../journal/sections';
import { IMPRESSIONS_HEADING } from '../prayer/impressions';
import { PRAYER_LOG_SCHEMA_VERSION } from '../prayer/prayer_log';
import { PRAYER_SCHEMA_VERSION } from '../prayer/prayer_note';
import type { PluginSettings } from '../settings';

/** Path of the generated file inside the AI folder; one subfolder per plugin. */
export const FORMAT_FILE_NAME = 'journal-prayer/format.md';

/** Settings the description depends on. */
export type FormatSettings = Pick<
	PluginSettings,
	'journalFolder' | 'eventFolder' | 'sections' | 'prayerFolder' | 'prayerLogFolder' | 'prayerLists' | 'prayerTitle'
>;

/** Text safe for one table cell. */
function cell(text: string): string {
	return text.replace(/\|/g, '\\|');
}

/** Inline code (empty shown as a dash). */
function code(text: string): string {
	return text === '' ? '–' : `\`${text}\``;
}

/** Markdown table from a header and rows. */
function table(header: readonly string[], rows: readonly string[][]): string[] {
	return [
		`| ${header.join(' | ')} |`,
		`|${header.map(() => '---').join('|')}|`,
		...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
	];
}

/** Heading of a section id, or null if the section is not configured. */
function heading_of(settings: FormatSettings, id: string): string | null {
	return settings.sections.find((s) => s.id === id)?.heading ?? null;
}

/** Section about the plugin's files and the editing rules. */
function render_overview(settings: FormatSettings): string[] {
	return [
		'## Files',
		'',
		...table(
			['File', 'Content'],
			[
				[`\`${settings.journalFolder}/YYYY/YYYY-MM-DD.md\``, 'one journal note per day'],
				[`\`${settings.eventFolder}/<name>.md\``, 'one note per event (one or more days)'],
				[`\`${settings.prayerFolder}/prayer_<name>.md\``, 'one prayer note per person or topic'],
				[`\`${settings.prayerLogFolder}/<device>.md\``, 'prayer log, one file per device'],
			],
		),
		'',
		'Editing rules:',
		'',
		'- Change only the lines concerned; keep everything else (other frontmatter properties, also',
		'  those of other plugins, unknown headings, free text, indentation, line endings) unchanged.',
		'- Notes with a higher `*-schema` number than described here are a newer format: read only.',
		'- Prayer logs are append-only; never rewrite or reorder them.',
	];
}

/** Section about journal notes. */
function render_journal(settings: FormatSettings): string[] {
	const rows = settings.sections.map((s) => [code(s.id), code(s.heading), s.hint || '–']);
	const prayer = heading_of(settings, 'prayer');
	const bible = heading_of(settings, 'bible');
	const lines = [
		'## Journal notes',
		'',
		'```markdown',
		'---',
		`journal-schema: ${JOURNAL_SCHEMA_VERSION}`,
		'---',
		...settings.sections.slice(0, 2).flatMap((s, i) => [...(i > 0 ? [''] : []), `## ${s.heading}`, '…']),
		'```',
		'',
		`- Path \`${settings.journalFolder}/<year>/<YYYY-MM-DD>.md\`; the file name is the date.`,
		`- Frontmatter: \`journal-schema: ${JOURNAL_SCHEMA_VERSION}\`; imported notes also have`,
		'  `journal-source: diarium` (imported once from the Android app Diarium).',
		'- Sections are `##` headings in this order (from the settings). The plugin finds a section by',
		'  its heading text; only sections with content exist in the file. The hint is only shown in',
		'  the editor, never written. Other headings and free text belong to the user.',
		'',
		...table(['Id', 'Heading', 'Hint (display only)'], rows),
		'',
		'- Content of a section: free Markdown up to the next heading of level 1 or 2.',
		'- Attachments of imported notes are embedded (`![[media/diary/YYYY-MM-DD_<file>]]`): images',
		'  at the end of the `thoughts` section, voice messages at the end of `evening`. Several',
		'  imported entries of one day start with their time in italics (`*07:25*`).',
	];
	if (bible !== null) {
		lines.push(
			`- Bible reading (button, appended to \`## ${bible}\`): passages as \`b:\` references of the`,
			'  plugin bible-annotating, then one link per reading plan to its reading note of the day.',
			'  Label `Gelesen` (German app) or `Read`:',
			'',
			'  ```markdown',
			'  - Gelesen: `b:Hebr 2`, `b:Ps 114`',
			'  - [[Bibelstudium/Lesepläne/Plan/2026-11-30|Bibellese · Plan]]',
			'  ```',
			'',
		);
	}
	if (prayer !== null) {
		lines.push(
			`- Answered prayer (appended to \`## ${prayer}\` of the day it was marked answered), with`,
			'  the optional note on the answer indented below. Label `Erhört` (German app) or `Answered`:',
			'',
			'  ```markdown',
			'  - ✅ Erhört: [[prayer_anna|Gebet: Anna]] – New job',
			'  \t- Starts on 1 January',
			'  ```',
			`- Impression while praying (appended to \`## ${prayer}\` of that day, also in the prayer note):`,
			'  `- 💡 [[prayer_anna|Gebet: Anna]] – Isaiah 41:10 came to mind`',
		);
	}
	return lines;
}

/** Section about event notes. */
function render_events(settings: FormatSettings): string[] {
	return [
		'## Events',
		'',
		'```markdown',
		'---',
		'title: "Freizeit: Schweden"',
		'event-start: 2026-07-14',
		'event-end: 2026-07-20',
		'---',
		'Free text of the user (review, photos …).',
		'```',
		'',
		`- Path \`${settings.eventFolder}/<name>.md\` (subfolders allowed). A note is an event only with a`,
		'  valid `event-start: YYYY-MM-DD`; other notes in the folder are ignored.',
		'- `event-end` is optional and inclusive; missing, invalid or not after the start = one-day event.',
		'- Name: `title`, else the file name. Events may overlap.',
		'- The journal notes of the event days are linked only in the display (computed from the dates);',
		'  nothing is written into journal notes. To move or extend an event, change only its dates.',
	];
}

/** Section about prayer notes. */
function render_prayer_notes(settings: FormatSettings): string[] {
	const lists = settings.prayerLists.map((l) => `\`${l}\``).join(', ') || 'none configured';
	return [
		'## Prayer notes',
		'',
		'```markdown',
		'---',
		'title: "Gebet: Anna"',
		'aliases:',
		'  - "Gebet: Anna"',
		`prayer-schema: ${PRAYER_SCHEMA_VERSION}`,
		'prayer-subject: "[[Anna Muster]]"',
		'prayer-list: Familie',
		'prayer-cycle: 1w',
		'---',
		'- [ ] Exam in February [created:: 2026-12-03] [deadline:: 2027-02-15]',
		'\t- especially maths',
		'\t- 🔄 2026-12-06 Started studying with a friend',
		'- [?] Talk with the doctor [created:: 2026-11-20] [ask:: 2026-12-02]',
		'- [x] New job [created:: 2026-10-01] [answered:: 2026-12-03]',
		'\t- ✅ 2026-12-03 Starts on 1 January',
		'- [-] Everything [created:: 2026-09-01] [archived:: 2026-12-05]',
		'',
		`## ${IMPRESSIONS_HEADING}`,
		'',
		'- 2026-12-05 Isaiah 41:10 came to mind',
		'- 2026-12-06 Be brave in the new job [share:: open]',
		'```',
		'',
		`- Folder \`${settings.prayerFolder}/\`. File name \`prayer_<name>.md\`: name in lower case,`,
		'  umlauts transcribed (`ä` → `ae`, `ß` → `ss`), every other character outside `a-z0-9`',
		'  becomes `_`; taken names get `_2`, `_3` … The display name is `title` (also an alias),',
		`  made from the template \`${settings.prayerTitle}\`; earlier notes may start with \`Prayer: \`.`,
		'',
		...table(
			['Property', 'Meaning'],
			[
				['`prayer-schema`', `format version, currently ${PRAYER_SCHEMA_VERSION}; marks the note as a prayer note`],
				['`prayer-subject`', 'optional link to the note of the person; topics have none'],
				['`prayer-list`', `group in the overview, optional; configured order: ${lists}`],
				['`prayer-cycle`', 'optional own cycle; missing or invalid → the note takes part in the rounds of its list'],
				['`prayer-paused`', 'optional; `true` = never due (lists can also be paused in the settings)'],
			],
		),
		'',
		'- Cycle: an interval `<n>d`, `<n>w` or `<n>m` (days, weeks, calendar months), or weekdays',
		'  `mon tue wed thu fri sat sun`, separated by commas or spaces (`mon, thu`).',
		'- Requests: top-level task lines `- [ ] text` with inline fields `[created:: YYYY-MM-DD]` and',
		'  after answering `- [x] … [answered:: YYYY-MM-DD]`; closed without an answer (too general,',
		'  outdated) `- [-] … [archived:: YYYY-MM-DD]`. `- [?] … [ask:: YYYY-MM-DD]`: no longer prayed',
		'  for, ask how it turned out. Optional `[deadline:: YYYY-MM-DD]`: from the day after, an open',
		'  request counts as "ask" too (not written). Optional `[prayed-before:: n]` (only by hand): days',
		'  prayed before the prayer log, added to the count of prayer days of the request. Indented lines below the task (plain or list items)',
		'  continue its text; fields stay on the first line. Notes start at the first indented item with',
		'  a marker: `- 🔄 YYYY-MM-DD` update, `- ✅ YYYY-MM-DD` note on the answer, `- 🗃️ YYYY-MM-DD`',
		'  reason for archiving (further lines of a note indented below it). New requests go after the last open one, else before the first',
		'  closed one, else at the end (before the impressions section). Text above and below the',
		'  requests belongs to the user.',
		`- \`## ${IMPRESSIONS_HEADING}\`: encouragements and impressions while praying, one line`,
		'  `- YYYY-MM-DD text` each, newest at the end; the section is added at the end when missing.',
		'  `[share:: open]` at the end: to pass on to the person (listed under "Ask"); once passed on',
		'  it becomes `[shared:: YYYY-MM-DD]`. A link to an audio file in the line is the voice note',
		'  the text was transcribed from.',
		'- If the person note is a MOC Tree folder note (`children`), the prayer note is listed there.',
	];
}

/** Section about the prayer log and when a note is due. */
function render_prayer_log(settings: FormatSettings): string[] {
	return [
		'## Prayer log',
		'',
		'```markdown',
		'---',
		`prayer-log-schema: ${PRAYER_LOG_SCHEMA_VERSION}`,
		'---',
		'2026-12-03 [[prayer_anna]]',
		'2026-12-04 [[prayer_gemeinde]]',
		'```',
		'',
		`- \`${settings.prayerLogFolder}/<device>.md\`, one file per device (avoids sync conflicts);`,
		'  one line `YYYY-MM-DD [[link]]` per prayer, link to the prayer note (shortest unique link',
		'  text). All files are read together; unreadable lines are skipped.',
		'- Rounds (notes without own cycle, per list; computed from the logs only): a round ends once',
		'  every note of the list was prayed for in it, the next one starts the following day. A round',
		'  starting on day S counts the notes first prayed for on or before S; notes never prayed for',
		'  are open in the current round. Paused notes and lists do not take part. No due dates.',
		'- Own cycle: never prayed → due. Interval: last prayer + cycle ≤ today (month end clamps:',
		'  31 Jan + 1m = 28 Feb). Weekdays: due if one of the days was after the last prayer, up to',
		'  and including today; missed days do not pile up.',
	];
}

/** Whole file content; changes only with a plugin update or the settings above. */
export function render_format(settings: FormatSettings): string {
	return [
		'# Journal and Prayer formats',
		'',
		'Generated by the Obsidian plugin Journal and Prayer. Do not edit this file; it describes the',
		'formats only. The data are the notes themselves. Headings and list names are content in the',
		"user's language; the examples are German.",
		'',
		...render_overview(settings),
		'',
		...render_journal(settings),
		'',
		...render_events(settings),
		'',
		...render_prayer_notes(settings),
		'',
		...render_prayer_log(settings),
		'',
	].join('\n');
}
