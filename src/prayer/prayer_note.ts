import { format_scalar } from '../shared/yaml_scalar';

/** Current version of the prayer note format (frontmatter `prayer-schema`). */
export const PRAYER_SCHEMA_VERSION = 1;

/** Values of a new prayer note. */
export interface NewPrayerNote {
	/** Shown title, also the first alias for MOC Tree. */
	title: string;
	/** Link to the person's note, or null for a topic. */
	subject: string | null;
	/** Prayer list; empty = none. */
	list: string;
	/** Cycle in written form, e.g. `1w`; empty = rounds (no `prayer-cycle`). */
	cycle: string;
}

/** Content of a new prayer note: frontmatter only. */
export function prayer_note_text(note: NewPrayerNote): string {
	const value = (v: string): string => format_scalar(v, '');
	const lines = ['---', `title: ${value(note.title)}`, 'aliases:', `  - ${value(note.title)}`];
	lines.push(`prayer-schema: ${PRAYER_SCHEMA_VERSION}`);
	if (note.subject !== null) lines.push(`prayer-subject: ${value(note.subject)}`);
	if (note.list !== '') lines.push(`prayer-list: ${value(note.list)}`);
	// Validated cycles are plain YAML strings; quoting `1w` would only add noise.
	if (note.cycle !== '') lines.push(`prayer-cycle: ${note.cycle}`);
	lines.push('---', '');
	return lines.join('\n');
}
