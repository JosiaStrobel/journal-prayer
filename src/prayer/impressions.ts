import { append_to_section, find_sections } from '../journal/sections';
import type { SectionDef } from '../settings';

/** Heading of the impressions section in a prayer note (a name the plugin reads: English). */
export const IMPRESSIONS_HEADING = 'Impressions';

const DEFS: readonly SectionDef[] = [{ id: 'impressions', heading: IMPRESSIONS_HEADING, hint: '' }];
const ENTRY = /^[-*+][ \t]+(?:(\d{4}-\d{2}-\d{2})(?:[ \t]+|$))?(.*)$/;

/** An encouragement or impression written down while praying. */
export interface Impression {
	line: number;
	/** Date at the start of the entry, or null if missing. */
	date: string | null;
	text: string;
}

/** First line of the impressions section (its heading), or null if the note has none. */
export function impressions_heading_line(lines: readonly string[]): number | null {
	return find_sections(lines, DEFS)[0]?.line ?? null;
}

/** Entries `- YYYY-MM-DD text` of the impressions section in note order; other lines are skipped. */
export function parse_impressions(lines: readonly string[]): Impression[] {
	const section = find_sections(lines, DEFS)[0];
	if (!section) return [];
	const result: Impression[] = [];
	for (let i = section.line + 1; i < section.end; i++) {
		const m = ENTRY.exec(lines[i]!.replace(/\r$/, ''));
		if (m && m[2]!.trim() !== '') result.push({ line: i, date: m[1] ?? null, text: m[2]!.trim() });
	}
	return result;
}

/** Append `- date text` (one line) to the impressions section, adding the section at the end if missing. */
export function add_impression(text: string, impression: string, date: string): string {
	const body = impression.replace(/[\r\n]+/g, ' ').trim();
	if (body === '') return text;
	return append_to_section(text, DEFS, 'impressions', [`- ${date} ${body}`]);
}

/** Journal line for an impression: `- 💡 <link> – <text>`. */
export function impression_journal_line(link: string, impression: string): string {
	return `- 💡 ${link} – ${impression.replace(/[\r\n]+/g, ' ').trim()}`;
}
