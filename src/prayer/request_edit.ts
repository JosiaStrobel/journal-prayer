import { body_start } from '../shared/frontmatter';
import { parse_requests, type PrayerRequest } from './requests';

/** Line-wise edits of prayer requests; every function returns the whole new text. */

const LIST_ITEM = /^[ \t]*[-*+][ \t]/;
const CHECKBOX = /^([-*+][ \t]+\[)([ xX])(\])/;
const ANSWERED_FIELD = /[ \t]*\[answered::[^\]]*\]/;

/** One line of free text: line breaks become spaces, surrounding blanks trimmed. */
export function one_line(text: string): string {
	return text.replace(/[\r\n]+/g, ' ').trim();
}

/** Line ending `\r` if the text uses CRLF, else empty. */
function eol(text: string): string {
	return text.includes('\r\n') ? '\r' : '';
}

/** Insert `new_lines` before line `at` (line strings without `\n`). */
function insert(lines: readonly string[], at: number, new_lines: readonly string[]): string {
	return [...lines.slice(0, at), ...new_lines, ...lines.slice(at)].join('\n');
}

/**
 * Add an open request `- [ ] text [created:: date]`: after the last open request and its notes,
 * else before the first answered one, else at the end of the note (blank line after other text).
 */
export function add_request(text: string, request: string, date: string): string {
	const cr = eol(text);
	const lines = text.split('\n');
	const line = `- [ ] ${one_line(request)} [created:: ${date}]${cr}`;
	const requests = parse_requests(lines);
	const open = requests.filter((r) => !r.answered);
	if (open.length > 0) return insert(lines, open[open.length - 1]!.end, [line]);
	if (requests.length > 0) return insert(lines, requests[0]!.line, [line]);
	const start = body_start(lines);
	let last = lines.length - 1;
	while (last >= start && lines[last]!.trim() === '') last--;
	const gap = last >= start && !LIST_ITEM.test(lines[last]!) ? [cr] : [];
	const rest = lines.slice(last + 1);
	// Keep a final newline: trailing blank lines stay after the new line.
	return [...lines.slice(0, last + 1), ...gap, line, ...(rest.length > 0 ? rest : [''])].join('\n');
}

/** The request whose task line is still `raw`: at `line` if unchanged, else the only other match. */
export function find_request(lines: readonly string[], line: number, raw: string): PrayerRequest | null {
	const requests = parse_requests(lines);
	const at = requests.find((r) => r.line === line && r.raw === raw);
	if (at) return at;
	const same = requests.filter((r) => r.raw === raw);
	return same.length === 1 ? same[0]! : null;
}

/** Indentation for a new note line below a request: that of its notes, else a tab. */
function note_indent(lines: readonly string[], request: PrayerRequest): string {
	const indents = lines
		.slice(request.line + 1, request.end)
		.filter((l) => l.trim() !== '')
		.map((l) => /^[ \t]*/.exec(l)![0]);
	if (indents.length === 0) return '\t';
	return indents.reduce((a, b) => (b.length < a.length ? b : a));
}

/**
 * Mark a request answered: `[x]`, `[answered:: date]` at the end of the line (an existing field
 * is replaced) and an optional note line below its notes. Null if the request is not found.
 */
export function mark_answered(text: string, line: number, raw: string, date: string, note = ''): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request) return null;
	const without = request.raw.replace(ANSWERED_FIELD, '').replace(CHECKBOX, '$1x$3').trimEnd();
	const next = [...lines];
	next[request.line] = `${without} [answered:: ${date}]${cr}`;
	const body = one_line(note);
	if (body === '') return next.join('\n');
	return insert(next, request.end, [`${note_indent(lines, request)}- ${body}${cr}`]);
}

/** Take back an answer: `[ ]` and no `answered` field; notes stay. Null if not found. */
export function unmark_answered(text: string, line: number, raw: string): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request) return null;
	lines[request.line] = request.raw.replace(ANSWERED_FIELD, '').replace(CHECKBOX, '$1 $3').trimEnd() + cr;
	return lines.join('\n');
}

/** Journal lines for an answered request: `- ✅ <label>: <link> – <text>` and the note indented. */
export function answered_journal_lines(label: string, link: string, request: string, note = ''): string[] {
	const lines = [`- ✅ ${label}: ${link} – ${one_line(request)}`];
	const body = one_line(note);
	if (body !== '') lines.push(`\t- ${body}`);
	return lines;
}
