/** Bible reading of a day for the journal: reading-log lines and lines to add to the note. */

/** Newest reading-log format this plugin can read (bible-annotating `reading-log-schema`). */
export const READING_LOG_SCHEMA_VERSION = 1;

/** A note about the day's reading of one plan, as a ready Markdown link. */
export interface ReadingNoteLink {
	/** Vault path, used to recognize an existing link. */
	path: string;
	link: string;
}

const LOG_LINE = /^(\d{4}-\d{2}-\d{2})[ \t]+(\S.*?)\s*$/;

/** Passages read on `date` according to a reading-log text, in file order. */
export function readings_on(log_text: string, date: string): string[] {
	const result: string[] = [];
	for (const line of log_text.split('\n')) {
		const m = LOG_LINE.exec(line);
		if (m?.[1] === date) result.push(m[2]!);
	}
	return result;
}

/** True if the note already contains a `b:` or `!b:` reference to the passage. */
function has_passage(note: string, passage: string): boolean {
	return note.includes(`\`b:${passage}\``) || note.includes(`\`!b:${passage}\``);
}

/** True if the note already links the file at `path`. */
function has_link(note: string, { path, link }: ReadingNoteLink): boolean {
	return note.includes(link) || note.includes(path.replace(/\.md$/, ''));
}

/**
 * Lines to add to the note for a day's reading: one line with the passages not yet in the note,
 * one per reading note not yet linked. Empty if there is nothing new.
 */
export function bible_reading_lines(
	note: string,
	passages: readonly string[],
	notes: readonly ReadingNoteLink[],
	read_label: string,
): string[] {
	const fresh = [...new Set(passages)].filter((p) => !has_passage(note, p));
	const lines = fresh.length > 0 ? [`- ${read_label}: ${fresh.map((p) => `\`b:${p}\``).join(', ')}`] : [];
	for (const n of notes) if (!has_link(note, n)) lines.push(`- ${n.link}`);
	return lines;
}
