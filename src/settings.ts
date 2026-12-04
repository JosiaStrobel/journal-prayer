/** Current version of the stored settings format. */
export const SETTINGS_SCHEMA_VERSION = 1;

/** One journal section: stable internal id, heading in the note, hint shown under empty headings. */
export interface SectionDef {
	id: string;
	heading: string;
	hint: string;
}

/** Plugin settings as stored in data.json. */
export interface PluginSettings {
	schemaVersion: number;
	/** Root folder of the journal notes (`<folder>/<year>/<date>.md`). */
	journalFolder: string;
	/** Journal sections in note order. */
	sections: SectionDef[];
}

/** Default sections; headings are note content and therefore German. */
export const DEFAULT_SECTIONS: readonly Readonly<SectionDef>[] = [
	{ id: 'dream', heading: 'Traum', hint: 'Was hast du geträumt?' },
	{ id: 'thoughts', heading: 'Gedanken', hint: 'Was beschäftigt dich?' },
	{ id: 'prayer', heading: 'Gebet', hint: 'Erhörungen, was Gott dir gesagt hat' },
	{ id: 'bible', heading: 'Bibel', hint: 'Verse, die dich angesprochen haben' },
	{ id: 'evening', heading: 'Abend', hint: 'Wie war dein Tag? (Sprachnachricht)' },
];

/** Defaults for missing or invalid settings. */
export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	journalFolder: 'Journal',
	sections: DEFAULT_SECTIONS.map((s) => ({ ...s })),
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

/** Validate raw stored data, migrate old schema versions and fill in defaults. */
export function parse_settings(raw: unknown): PluginSettings {
	const settings: PluginSettings = { ...DEFAULT_SETTINGS, sections: parse_sections(undefined) };
	if (!is_record(raw)) return settings;
	// Migrate older schema versions here, then copy validated fields from raw.
	if (typeof raw.journalFolder === 'string' && clean_folder(raw.journalFolder) !== '') {
		settings.journalFolder = clean_folder(raw.journalFolder);
	}
	if (raw.sections !== undefined) settings.sections = parse_sections(raw.sections);
	return settings;
}

/** A section id not used yet, for sections added in the settings. */
export function new_section_id(sections: readonly SectionDef[]): string {
	let n = 1;
	while (sections.some((s) => s.id === `section-${n}`)) n++;
	return `section-${n}`;
}
