import { body_start } from '../shared/frontmatter';
import { impressions_heading_line } from './impressions';
import { parse_requests, type PrayerRequest, type RequestState } from './requests';

/** Line-wise edits of prayer requests; every function returns the whole new text. */

const LIST_ITEM = /^[ \t]*[-*+][ \t]/;
const CHECKBOX = /^([-*+][ \t]+\[)([ xX?-])(\])/;
const STATE_FIELDS = /[ \t]*\[(?:answered|archived|ask)::[^\]]*\]/g;
const DEADLINE_FIELD = /[ \t]*\[deadline::[^\]]*\]/g;

/** A closed state; its field name equals the state. */
export type ClosedState = 'answered' | 'archived';

const MARK: Record<RequestState, string> = { open: ' ', ask: '?', answered: 'x', archived: '-' };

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
 * Add an open request `- [ ] text [created:: date]` (plus `[deadline:: …]` if given): after the
 * last open request and its notes, else before the first other one, else at the end of the note
 * or before its impressions section (blank line after other text).
 */
export function add_request(text: string, request: string, date: string, deadline: string | null = null): string {
	const cr = eol(text);
	const lines = text.split('\n');
	const due = deadline !== null ? ` [deadline:: ${deadline}]` : '';
	const line = `- [ ] ${one_line(request)} [created:: ${date}]${due}${cr}`;
	const requests = parse_requests(lines);
	const open = requests.filter((r) => r.state === 'open');
	if (open.length > 0) return insert(lines, open[open.length - 1]!.end, [line]);
	if (requests.length > 0) return insert(lines, requests[0]!.line, [line]);
	const start = body_start(lines);
	// Before the impressions section, if the note has one.
	const stop = impressions_heading_line(lines) ?? lines.length;
	let last = stop - 1;
	while (last >= start && lines[last]!.trim() === '') last--;
	const gap = last >= start && !LIST_ITEM.test(lines[last]!) ? [cr] : [];
	if (stop < lines.length) {
		const blanks = lines.slice(last + 1, stop);
		return [...lines.slice(0, last + 1), ...gap, line, ...(blanks.length > 0 ? blanks : [cr]), ...lines.slice(stop)].join('\n');
	}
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

/** Task line with checkbox `state`, without state fields, plus `[state:: date]` unless open. */
function with_state(raw: string, state: RequestState, date: string | null): string {
	const line = raw.replace(STATE_FIELDS, '').replace(CHECKBOX, `$1${MARK[state]}$3`).trimEnd();
	return state === 'open' || date === null ? line : `${line} [${state}:: ${date}]`;
}

/**
 * Close a request as answered (`[x]`) or archived (`[-]`) with `[<state>:: date]` at the end of
 * the line (existing closing fields are replaced) and an optional note line below its notes.
 * Null if the request is not found.
 */
export function close_request(
	text: string,
	line: number,
	raw: string,
	state: ClosedState,
	date: string,
	note = '',
): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request) return null;
	const next = [...lines];
	next[request.line] = with_state(request.raw, state, date) + cr;
	const body = one_line(note);
	if (body === '') return next.join('\n');
	return insert(next, request.end, [`${note_indent(lines, request)}- ${body}${cr}`]);
}

/**
 * Switch a closed request between answered and archived; the date stays (`today` if it had none),
 * notes stay. Null if the request is not found or open.
 */
export function switch_closed(text: string, line: number, raw: string, today: string): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request || request.state === 'open') return null;
	const date = (request.state === 'answered' ? request.answered_on : request.archived_on) ?? today;
	lines[request.line] = with_state(request.raw, request.state === 'answered' ? 'archived' : 'answered', date) + cr;
	return lines.join('\n');
}

/**
 * Reopen a request: `[ ]`, no `answered`/`archived`/`ask` field; with `today`, a deadline before
 * it is removed too. Notes stay. Null if not found or nothing changes.
 */
export function reopen_request(text: string, line: number, raw: string, today: string | null = null): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request) return null;
	let next = with_state(request.raw, 'open', null);
	if (today !== null && request.deadline !== null && request.deadline < today) next = next.replace(DEADLINE_FIELD, '').trimEnd();
	lines[request.line] = next + cr;
	return lines.join('\n');
}

/** Move a request to "ask": `[?]` and `[ask:: date]`. Null if not found. */
export function mark_ask(text: string, line: number, raw: string, date: string): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request) return null;
	lines[request.line] = with_state(request.raw, 'ask', date) + cr;
	return lines.join('\n');
}

/** Set (`date`) or remove (null) the deadline of a request. Null if not found. */
export function set_deadline(text: string, line: number, raw: string, date: string | null): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request) return null;
	const without = request.raw.replace(DEADLINE_FIELD, '').trimEnd();
	lines[request.line] = (date === null ? without : `${without} [deadline:: ${date}]`) + cr;
	return lines.join('\n');
}

/** Journal lines for an answered request: `- ✅ <label>: <link> – <text>` and the note indented. */
export function answered_journal_lines(label: string, link: string, request: string, note = ''): string[] {
	const lines = [`- ✅ ${label}: ${link} – ${one_line(request)}`];
	const body = one_line(note);
	if (body !== '') lines.push(`\t- ${body}`);
	return lines;
}
