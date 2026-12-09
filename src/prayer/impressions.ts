import { append_to_section, find_sections } from '../journal/sections';
import type { SectionDef } from '../settings';
import { split_audio_links } from './impression_text';

/** Heading of the impressions section in a prayer note (a name the plugin reads: English). */
export const IMPRESSIONS_HEADING = 'Impressions';

const DEFS: readonly SectionDef[] = [{ id: 'impressions', heading: IMPRESSIONS_HEADING, hint: '' }];
const ENTRY = /^[-*+][ \t]+(?:(\d{4}-\d{2}-\d{2})(?:[ \t]+|$))?(.*)$/;

/** Field marking an impression to pass on, and the field set once it was passed on. */
const SHARE_OPEN = '[share:: open]';
const SHARE_FIELDS = /[ \t]*\[(?:share|shared)::[^\]]*\]/g;
const SHARED_ON = /\[shared::[ \t]*(\d{4}-\d{2}-\d{2})[ \t]*\]/;

/** Whether an impression is to be passed on: not marked, marked (open), or passed on. */
export type ShareState = 'none' | 'open' | 'shared';

/** An encouragement or impression written down while praying. */
export interface Impression {
	line: number;
	/** The whole line (without `\r`), to check it is unchanged before writing. */
	raw: string;
	/** Date at the start of the entry, or null if missing. */
	date: string | null;
	/** Text without the share fields. */
	text: string;
	share: ShareState;
	/** Date it was passed on, or null. */
	shared_on: string | null;
}

/** Share state of an entry line. */
function share_state(raw: string): { share: ShareState; shared_on: string | null } {
	const on = SHARED_ON.exec(raw);
	if (on) return { share: 'shared', shared_on: on[1]! };
	if (/\[shared::/.test(raw)) return { share: 'shared', shared_on: null };
	return { share: /\[share::[ \t]*open[ \t]*\]/.test(raw) ? 'open' : 'none', shared_on: null };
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
		const raw = lines[i]!.replace(/\r$/, '');
		const m = ENTRY.exec(raw);
		const body = m?.[2]!.replace(SHARE_FIELDS, '').trim() ?? '';
		if (m && body !== '') result.push({ line: i, raw, date: m[1] ?? null, text: body, ...share_state(raw) });
	}
	return result;
}

/**
 * Append `- date text` (one line; with `[share:: open]` if `share`) to the impressions section,
 * adding the section at the end if missing.
 */
export function add_impression(text: string, impression: string, date: string, share = false): string {
	const body = impression.replace(/[\r\n]+/g, ' ').trim();
	if (body === '') return text;
	return append_to_section(text, DEFS, 'impressions', [`- ${date} ${body}${share ? ` ${SHARE_OPEN}` : ''}`]);
}

/** The entry at `line` if it still reads `raw`, else the only entry reading `raw`; null otherwise. */
function find_impression(lines: readonly string[], line: number, raw: string): Impression | null {
	const all = parse_impressions(lines);
	const at = all.find((i) => i.line === line && i.raw === raw);
	if (at) return at;
	const same = all.filter((i) => i.raw === raw);
	return same.length === 1 ? same[0]! : null;
}

/** Replace the share fields of an entry with `field` (none if empty). Null if the entry is not found. */
function with_share_field(text: string, line: number, raw: string, field: string): string | null {
	const lines = text.split('\n');
	const entry = find_impression(lines, line, raw);
	if (!entry) return null;
	const cr = lines[entry.line]!.endsWith('\r') ? '\r' : '';
	const base = entry.raw.replace(SHARE_FIELDS, '').trimEnd();
	lines[entry.line] = (field ? `${base} ${field}` : base) + cr;
	return lines.join('\n');
}

/** Mark an entry as passed on: `[share:: open]` → `[shared:: date]`. Null if not found. */
export function mark_shared(text: string, line: number, raw: string, date: string): string | null {
	return with_share_field(text, line, raw, `[shared:: ${date}]`);
}

/** Remove the share fields of an entry (not to pass on). Null if not found. */
export function unmark_share(text: string, line: number, raw: string): string | null {
	return with_share_field(text, line, raw, '');
}

/** Mark an entry to pass on (`[share:: open]`, replaces `[shared:: …]`). Null if not found. */
export function mark_share(text: string, line: number, raw: string): string | null {
	return with_share_field(text, line, raw, SHARE_OPEN);
}

/**
 * Replace the text of an entry; bullet, indentation, date, audio links and share fields stay.
 * Null if the entry is not found or the new text is empty.
 */
export function edit_impression(text: string, line: number, raw: string, impression: string): string | null {
	const body = impression.replace(/[\r\n]+/g, ' ').trim();
	const lines = text.split('\n');
	const entry = find_impression(lines, line, raw);
	if (!entry || body === '') return null;
	const cr = lines[entry.line]!.endsWith('\r') ? '\r' : '';
	const head = /^([-*+][ \t]+)/.exec(entry.raw)![1]!;
	const fields = entry.raw.match(SHARE_FIELDS)?.map((f) => f.trim()) ?? [];
	const parts = [entry.date ?? '', body, ...split_audio_links(entry.text).links, ...fields].filter((p) => p !== '');
	lines[entry.line] = head + parts.join(' ') + cr;
	return lines.join('\n');
}

/** Remove an entry. Null if not found. */
export function delete_impression(text: string, line: number, raw: string): string | null {
	const lines = text.split('\n');
	const entry = find_impression(lines, line, raw);
	if (!entry) return null;
	lines.splice(entry.line, 1);
	return lines.join('\n');
}

/**
 * Draft of the impression field after a voice note: the text of the recording, then the audio link
 * on the same line; below the earlier draft if there is one. Empty parts are left out.
 */
export function append_voice_note(draft: string, text: string, link: string | null): string {
	const added = [text.trim(), link ?? ''].filter((part) => part !== '').join(' ');
	if (added === '') return draft;
	const before = draft.trimEnd();
	return before === '' ? added : `${before}\n${added}`;
}

/** Journal line for an impression: `- 💡 <link> – <text>`. */
export function impression_journal_line(link: string, impression: string): string {
	return `- 💡 ${link} – ${impression.replace(/[\r\n]+/g, ' ').trim()}`;
}
