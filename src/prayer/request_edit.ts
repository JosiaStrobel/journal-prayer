import { body_start } from '../shared/frontmatter';
import { impressions_heading_line } from './impressions';
import { first_line, NOTE_MARKS, parse_requests, type PrayerRequest, type RequestState } from './requests';

/** Line-wise edits of prayer requests; every function returns the whole new text. */

const LIST_ITEM = /^[ \t]*[-*+][ \t]/;
const CHECKBOX = /^([-*+][ \t]+\[)([ xX?-])(\])/;
const STATE_FIELDS = /[ \t]*\[(?:answered|archived|ask)::[^\]]*\]/g;
const DEADLINE_FIELD = /[ \t]*\[deadline::[^\]]*\]/g;
const TASK_PREFIX = /^([-*+][ \t]+\[[^\]]\][ \t]?)(.*)$/;
const FIELD = /\[[a-z][a-z0-9-]*::[^\]]*\]/g;

/** A closed state; its field name equals the state. */
export type ClosedState = 'answered' | 'archived';

const MARK: Record<RequestState, string> = { open: ' ', ask: '?', answered: 'x', archived: '-' };

/** One line of free text: line breaks become spaces, surrounding blanks trimmed. */
export function one_line(text: string): string {
	return text.replace(/[\r\n]+/g, ' ').trim();
}

/** Lines of a multi-line text, trimmed, blank lines dropped. */
export function text_lines(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter((l) => l !== '');
}

/**
 * Lines of a request text: the first trimmed, further lines keep their indentation relative to
 * each other (common indentation removed); blank lines dropped.
 */
export function request_text_lines(text: string): string[] {
	const lines = text
		.split(/\r?\n/)
		.map((l) => l.trimEnd())
		.filter((l) => l.trim() !== '');
	if (lines.length === 0) return [];
	const rest = lines.slice(1);
	const cut = Math.min(...rest.map((l) => /^[ \t]*/.exec(l)![0].length));
	return [lines[0]!.trim(), ...rest.map((l) => l.slice(cut))];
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
 * Add an open request `- [ ] text [created:: date]` (plus `[deadline:: …]` if given; further
 * lines of the text indented by a tab below it): after the
 * last open request and its notes, else before the first other one, else at the end of the note
 * or before its impressions section (blank line after other text).
 */
export function add_request(text: string, request: string, date: string, deadline: string | null = null): string {
	const cr = eol(text);
	const lines = text.split('\n');
	const due = deadline !== null ? ` [deadline:: ${deadline}]` : '';
	const [first = '', ...more] = request_text_lines(request);
	const block = [`- [ ] ${first} [created:: ${date}]${due}${cr}`, ...more.map((l) => `\t${l}${cr}`)];
	const requests = parse_requests(lines);
	const open = requests.filter((r) => r.state === 'open');
	if (open.length > 0) return insert(lines, open[open.length - 1]!.end, block);
	if (requests.length > 0) return insert(lines, requests[0]!.line, block);
	const start = body_start(lines);
	// Before the impressions section, if the note has one.
	const stop = impressions_heading_line(lines) ?? lines.length;
	let last = stop - 1;
	while (last >= start && lines[last]!.trim() === '') last--;
	const gap = last >= start && !LIST_ITEM.test(lines[last]!) ? [cr] : [];
	if (stop < lines.length) {
		const blanks = lines.slice(last + 1, stop);
		return [...lines.slice(0, last + 1), ...gap, ...block, ...(blanks.length > 0 ? blanks : [cr]), ...lines.slice(stop)].join('\n');
	}
	const rest = lines.slice(last + 1);
	// Keep a final newline: trailing blank lines stay after the new lines.
	return [...lines.slice(0, last + 1), ...gap, ...block, ...(rest.length > 0 ? rest : [''])].join('\n');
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
 * the line (existing closing fields are replaced) and an optional note `- ✅|🗃️ date text` below its notes.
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
	return insert(next, request.end, [`${note_indent(lines, request)}- ${NOTE_MARKS[state]} ${date} ${body}${cr}`]);
}

/**
 * Add a closing note `- ✅|🗃️ date text` (mark by the request's state) below the notes of a closed
 * request, e.g. later on. Null if the request is not found, not closed, or the note is blank.
 */
export function add_closing_note(text: string, line: number, raw: string, date: string, note: string): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	const body = one_line(note);
	if (!request || (request.state !== 'answered' && request.state !== 'archived') || body === '') return null;
	return insert(lines, request.end, [`${note_indent(lines, request)}- ${NOTE_MARKS[request.state]} ${date} ${body}${cr}`]);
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

/** Task line with a new first text line; checkbox and inline fields stay (fields at the end). */
function with_text(raw: string, first: string): string {
	const m = TASK_PREFIX.exec(raw);
	if (!m) return raw;
	const fields = m[2]!.match(FIELD) ?? [];
	return [m[1]! + first, ...fields].join(' ');
}

/** Task line with deadline `date`, or without one (null). */
function with_deadline(raw: string, date: string | null): string {
	const without = raw.replace(DEADLINE_FIELD, '').trimEnd();
	return date === null ? without : `${without} [deadline:: ${date}]`;
}

/** Changes of the edit dialog; omitted = unchanged. */
export interface RequestChanges {
	/** New text, may have several lines; must not be blank. */
	text?: string;
	/** New deadline, null = none. */
	deadline?: string | null;
	/** Update to add below the notes as `- 🔄 date text` (further lines indented); blank = none. */
	update?: string;
}

/**
 * Edit a request: text (first line on the task line, fields kept; further lines indented below),
 * deadline, and an update `- 🔄 date text` below its notes. Only changed lines are replaced. Null if
 * the request is not found, its text is no longer `expected`, or the new text is blank.
 */
export function edit_request(
	text: string,
	line: number,
	raw: string,
	expected: string,
	changes: RequestChanges,
	date: string,
): string | null {
	const cr = eol(text);
	const lines = text.split('\n');
	const request = find_request(lines, line, raw);
	if (!request || request.text !== expected) return null;
	const indent = note_indent(lines, request);
	let task = request.raw;
	let body = lines.slice(request.line + 1, request.text_end);
	if (changes.text !== undefined) {
		const parts = request_text_lines(changes.text);
		if (parts.length === 0) return null;
		if (parts.join('\n') !== request.text) {
			task = with_text(task, parts[0]!);
			body = parts.slice(1).map((l) => `${indent}${l}${cr}`);
		}
	}
	if (changes.deadline !== undefined && changes.deadline !== request.deadline) task = with_deadline(task, changes.deadline);
	const update = text_lines(changes.update ?? '');
	const added =
		update.length === 0 ? [] : [`${indent}- ${NOTE_MARKS.update} ${date} ${update[0]!}${cr}`, ...update.slice(1).map((l) => `${indent}  ${l}${cr}`)];
	return [
		...lines.slice(0, request.line),
		task === request.raw ? lines[request.line]! : task + cr,
		...body,
		...lines.slice(request.text_end, request.end),
		...added,
		...lines.slice(request.end),
	].join('\n');
}

/** Journal lines for an update: `- 🔄 <link> – <request>: <update>`, further lines indented. */
export function update_journal_lines(link: string, request: string, update: string): string[] {
	const [first = '', ...more] = text_lines(update);
	return [`- 🔄 ${link} – ${first_line(request)}: ${first}`, ...more.map((l) => `  ${l}`)];
}

/** Journal lines for an answered request: `- ✅ <label>: <link> – <text>` and the note indented. */
export function answered_journal_lines(label: string, link: string, request: string, note = ''): string[] {
	const lines = [`- ✅ ${label}: ${link} – ${first_line(request)}`];
	const body = one_line(note);
	if (body !== '') lines.push(`\t- ${body}`);
	return lines;
}
