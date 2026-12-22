import { NAME_PLACEHOLDER } from './prayer/note_name';
import { clean_tag } from './prayer/note_search';
import type { DayLogDef } from './journal/day_logs';

/** Current version of the stored settings format. */
export const SETTINGS_SCHEMA_VERSION = 2;

/** One journal section: stable internal id, heading in the note, hint shown under empty headings. */
export interface SectionDef {
	id: string;
	heading: string;
	hint: string;
}

/** Built-in looks of journal notes; values are stored and used as CSS class suffix. */
export const NOTE_STYLES = ['default', 'parchment'] as const;
export type NoteStyle = (typeof NOTE_STYLES)[number];

/** Plugin settings as stored in data.json. */
export interface PluginSettings {
	schemaVersion: number;
	/** Root folder of the journal notes (`<folder>/<year>/<date>.md`). */
	journalFolder: string;
	/** Folder of the event notes (`event-start`, optional `event-end`). */
	eventFolder: string;
	/** Journal sections in note order. */
	sections: SectionDef[];
	/** Folder of the prayer notes. */
	prayerFolder: string;
	/** Prayer lists (groups in the overview) in display order. */
	prayerLists: string[];
	/** Show since when the current round of a list runs, under its heading in "Open". */
	showRoundAge: boolean;
	/** Prayer lists whose notes are never due (paused). */
	pausedLists: string[];
	/** Folder of the prayer logs (one file per device). */
	prayerLogFolder: string;
	/** Title template of new prayer notes, with `{name}`; note content, so not tied to the UI language. */
	prayerTitle: string;
	/** Optional MOC folder note that lists every new prayer note in `children`; empty = none. */
	prayerMocNote: string;
	/** Tag of person notes (without `#`), listed first in the person search; empty = off. */
	personTag: string;
	/** moment.js format of short dates in lists and buttons, e.g. `dd DD.MM.YY` → "Mo 03.12.26". */
	dateFormat: string;
	/** Show "On this day" above the calendar of the journal overview. */
	showOnThisDay: boolean;
	/** Hide the properties of journal notes in Live Preview and Reading view (Source mode shows them). */
	hideJournalProperties: boolean;
	/** moment.js format of the title shown instead of the inline title of journal notes. */
	titleFormat: string;
	/** Look of journal notes (background and font). */
	journalNoteStyle: NoteStyle;
	/** Logs written outside the plugin (e.g. work log), linked under the title of journal notes. */
	linkedDayLogs: DayLogDef[];
	/** Folder for generated AI helper files (shared convention with MOC Tree, Ripe, Drum Notes). */
	aiFolder: string;
	/** Keep `<aiFolder>/journal-prayer/format.md` (format description) up to date. */
	aiFormatFile: boolean;
}

/** Default sections; headings are note content and therefore German. */
export const DEFAULT_SECTIONS: readonly Readonly<SectionDef>[] = [
	{ id: 'dream', heading: 'Traum', hint: 'Was hast du geträumt?' },
	{ id: 'thoughts', heading: 'Gedanken', hint: 'Was beschäftigt dich?' },
	{ id: 'prayer', heading: 'Gebet', hint: 'Erhörungen, was Gott dir gesagt hat' },
	{ id: 'bible', heading: 'Bibel', hint: 'Verse, die dich angesprochen haben' },
	{ id: 'evening', heading: 'Tagesrückblick', hint: 'Wie war dein Tag? Wofür bist du dankbar?' },
];

/** Defaults for missing or invalid settings. */
export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	journalFolder: 'Journal',
	eventFolder: 'Journal/events',
	sections: DEFAULT_SECTIONS.map((s) => ({ ...s })),
	prayerFolder: 'prayer',
	prayerLists: ['Familie', 'Freunde', 'Gemeinde', 'Mission'],
	showRoundAge: true,
	pausedLists: [],
	prayerLogFolder: 'prayer-log',
	prayerTitle: 'Gebet: {name}',
	prayerMocNote: '',
	personTag: 'person',
	dateFormat: 'dd DD.MM.YY',
	showOnThisDay: false,
	hideJournalProperties: true,
	titleFormat: 'dddd, D. MMMM YYYY',
	journalNoteStyle: 'default',
	linkedDayLogs: [],
	aiFolder: '.ai-context',
	aiFormatFile: false,
};

const SECTION_ID = /^[a-z0-9][a-z0-9-]*$/;

/** True for plain objects. */
function is_record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Single-line text with surrounding whitespace removed. */
function clean_line(value: string): string {
	return value.replace(/[\r\n]+/g, ' ').trim();
}

/** Folder path without surrounding whitespace and slashes; empty means invalid. */
export function clean_folder(value: string): string {
	return value.trim().replace(/^\/+|\/+$/g, '');
}

/** Validate a stored section list: drop invalid entries and duplicate ids or headings. */
export function parse_sections(raw: unknown): SectionDef[] {
	if (!Array.isArray(raw)) return DEFAULT_SETTINGS.sections.map((s) => ({ ...s }));
	const result: SectionDef[] = [];
	for (const item of raw) {
		if (!is_record(item) || typeof item.id !== 'string' || typeof item.heading !== 'string') continue;
		const heading = clean_line(item.heading);
		if (!SECTION_ID.test(item.id) || heading === '') continue;
		if (result.some((s) => s.id === item.id || s.heading === heading)) continue;
		const hint = typeof item.hint === 'string' ? clean_line(item.hint) : '';
		result.push({ id: item.id, heading, hint });
	}
	return result;
}

/** Validate a stored list of names: single lines, no empty entries or duplicates. */
export function parse_names(raw: unknown, fallback: readonly string[]): string[] {
	if (!Array.isArray(raw)) return [...fallback];
	const result: string[] = [];
	for (const item of raw) {
		const name = typeof item === 'string' ? clean_line(item) : '';
		if (name !== '' && !result.includes(name)) result.push(name);
	}
	return result;
}

/** Validate stored linked day logs: label required and unique, folder cleaned (may be empty). */
export function parse_day_logs(raw: unknown): DayLogDef[] {
	if (!Array.isArray(raw)) return [];
	const result: DayLogDef[] = [];
	for (const item of raw) {
		if (!is_record(item) || typeof item.label !== 'string') continue;
		const label = clean_line(item.label);
		if (label === '' || result.some((log) => log.label === label)) continue;
		const folder = typeof item.folder === 'string' ? clean_folder(item.folder) : '';
		result.push({ label, folder });
	}
	return result;
}

/** Validate raw stored data, migrate old schema versions and fill in defaults. */
export function parse_settings(raw: unknown): PluginSettings {
	const settings: PluginSettings = {
		...DEFAULT_SETTINGS,
		sections: parse_sections(undefined),
		prayerLists: [...DEFAULT_SETTINGS.prayerLists],
		pausedLists: [],
		linkedDayLogs: [],
	};
	if (!is_record(raw)) return settings;
	// Migrate older schema versions here, then copy validated fields from raw.
	// v2: `prayerCycle` (default cycle) dropped; notes without `prayer-cycle` take part in rounds.
	if (typeof raw.journalFolder === 'string' && clean_folder(raw.journalFolder) !== '') {
		settings.journalFolder = clean_folder(raw.journalFolder);
	}
	if (typeof raw.eventFolder === 'string' && clean_folder(raw.eventFolder) !== '') {
		settings.eventFolder = clean_folder(raw.eventFolder);
	}
	if (raw.sections !== undefined) settings.sections = parse_sections(raw.sections);
	if (typeof raw.prayerFolder === 'string' && clean_folder(raw.prayerFolder) !== '') {
		settings.prayerFolder = clean_folder(raw.prayerFolder);
	}
	if (raw.prayerLists !== undefined) settings.prayerLists = parse_names(raw.prayerLists, DEFAULT_SETTINGS.prayerLists);
	if (raw.pausedLists !== undefined) settings.pausedLists = parse_names(raw.pausedLists, []);
	if (typeof raw.prayerLogFolder === 'string' && clean_folder(raw.prayerLogFolder) !== '') {
		settings.prayerLogFolder = clean_folder(raw.prayerLogFolder);
	}
	if (typeof raw.showRoundAge === 'boolean') settings.showRoundAge = raw.showRoundAge;
	if (typeof raw.prayerTitle === 'string' && clean_line(raw.prayerTitle).includes(NAME_PLACEHOLDER)) {
		settings.prayerTitle = clean_line(raw.prayerTitle);
	}
	if (typeof raw.prayerMocNote === 'string') settings.prayerMocNote = clean_folder(raw.prayerMocNote);
	if (typeof raw.personTag === 'string') settings.personTag = clean_tag(raw.personTag) ?? settings.personTag;
	if (typeof raw.dateFormat === 'string' && clean_line(raw.dateFormat) !== '') {
		settings.dateFormat = clean_line(raw.dateFormat);
	}
	if (typeof raw.showOnThisDay === 'boolean') settings.showOnThisDay = raw.showOnThisDay;
	if (typeof raw.hideJournalProperties === 'boolean') settings.hideJournalProperties = raw.hideJournalProperties;
	if (typeof raw.titleFormat === 'string' && clean_line(raw.titleFormat) !== '') {
		settings.titleFormat = clean_line(raw.titleFormat);
	}
	const style = NOTE_STYLES.find((v) => v === raw.journalNoteStyle);
	if (style) settings.journalNoteStyle = style;
	if (raw.linkedDayLogs !== undefined) settings.linkedDayLogs = parse_day_logs(raw.linkedDayLogs);
	if (typeof raw.aiFolder === 'string' && clean_folder(raw.aiFolder) !== '') {
		settings.aiFolder = clean_folder(raw.aiFolder);
	}
	if (typeof raw.aiFormatFile === 'boolean') settings.aiFormatFile = raw.aiFormatFile;
	return settings;
}

/** A section id not used yet, for sections added in the settings. */
export function new_section_id(sections: readonly SectionDef[]): string {
	let n = 1;
	while (sections.some((s) => s.id === `section-${n}`)) n++;
	return `section-${n}`;
}
