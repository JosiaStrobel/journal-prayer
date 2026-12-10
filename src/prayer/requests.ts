import { body_start } from '../shared/frontmatter';

/** Open, to ask about (`[?]`), answered (`[x]`) or archived (`[-]`, closed without an answer). */
export type RequestState = 'open' | 'ask' | 'answered' | 'archived';

/**
 * A prayer request: a top-level task line with inline fields; indented lines below continue its
 * text, from the first marked list item (`- 🔄 …`, `- ✅ …`, `- 🗃️ …`) on they are notes.
 */
export interface PrayerRequest {
	/** Line of the task. */
	line: number;
	/** Task line as written (without `\r`), to check it before writing. */
	raw: string;
	/** First line after the request and its notes. */
	end: number;
	state: RequestState;
	/**
	 * Text without inline fields; further lines (without common indentation, blank lines dropped)
	 * joined with `\n`.
	 */
	text: string;
	/** First line after the task line and its text lines (where the notes start). */
	text_end: number;
	/** Date `YYYY-MM-DD` from `[created:: …]`, or null. */
	created: string | null;
	/** Date `YYYY-MM-DD` from `[answered:: …]`, or null. */
	answered_on: string | null;
	/** Date `YYYY-MM-DD` from `[archived:: …]`, or null. */
	archived_on: string | null;
	/** Date `YYYY-MM-DD` from `[ask:: …]` (moved to "ask"), or null. */
	ask_on: string | null;
	/** Date `YYYY-MM-DD` from `[deadline:: …]`, or null. */
	deadline: string | null;
	/** Days prayed before the log (`[prayed-before:: n]`, added to the prayer fire by hand), else 0. */
	prayed_before: number;
	/** Marked notes and the lines after them, without the common indentation. */
	notes: string[];
}

const TASK = /^[-*+][ \t]+\[([ xX?-])\][ \t]?(.*)$/;
const STATES: Record<string, RequestState> = { ' ': 'open', '?': 'ask', '-': 'archived', x: 'answered', X: 'answered' };
const FIELD = /\[([a-z][a-z0-9-]*)::[ \t]*([^\]]*?)[ \t]*\]/g;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/;

/** Markers of notes the plugin writes below a request: update, note on the answer, on archiving. */
export const NOTE_MARKS = { update: '🔄', answered: '✅', archived: '🗃️' } as const;
/** First line of a marked note: an indented list item starting with a note marker. */
const NOTE_LINE = /^[ \t]+[-*+][ \t]+(?:🔄|✅|\u{1F5C3}\uFE0F?)/u;

/** Inline fields `[key:: value]` of a text and the text without them. */
export function inline_fields(raw: string): { text: string; fields: Map<string, string> } {
	const fields = new Map<string, string>();
	const text = raw
		.replace(FIELD, (_match, key: string, value: string) => {
			if (!fields.has(key)) fields.set(key, value);
			return '';
		})
		.replace(/[ \t]{2,}/g, ' ')
		.trim();
	return { text, fields };
}

/** Field value if it is a whole number ≥ 0, else 0. */
function count_field(fields: Map<string, string>, key: string): number {
	const value = fields.get(key) ?? '';
	return /^\d{1,6}$/.test(value) ? Number(value) : 0;
}

/** Field value if it is a date, else null. */
function date_field(fields: Map<string, string>, key: string): string | null {
	const value = fields.get(key);
	return value !== undefined && DATE.test(value) ? value : null;
}

/** Common leading whitespace of non-blank lines removed. */
function dedent(lines: readonly string[]): string[] {
	const indents = lines.filter((l) => l.trim() !== '').map((l) => /^[ \t]*/.exec(l)![0].length);
	const cut = indents.length > 0 ? Math.min(...indents) : 0;
	return lines.map((l) => l.slice(cut));
}

/** Prayer requests of a note (lines split at `\n`), outside frontmatter and code blocks. */
export function parse_requests(lines: readonly string[]): PrayerRequest[] {
	const result: PrayerRequest[] = [];
	let fence: string | null = null;
	for (let i = body_start(lines); i < lines.length; i++) {
		const line = lines[i]!.replace(/\r$/, '');
		const f = FENCE.exec(line);
		if (fence !== null) {
			if (f && f[1]![0] === fence[0] && f[1]!.length >= fence.length) fence = null;
			continue;
		}
		if (f) {
			fence = f[1]!;
			continue;
		}
		const m = TASK.exec(line);
		if (!m) continue;
		// Notes: following indented lines; blank lines only if more indented lines follow.
		let end = i + 1;
		for (let j = i + 1; j < lines.length; j++) {
			const next = lines[j]!.replace(/\r$/, '');
			if (/^[ \t]+\S/.test(next)) end = j + 1;
			else if (next.trim() !== '') break;
		}
		// Text: lines below the task up to the first marked note.
		let text_end = i + 1;
		while (text_end < end && !NOTE_LINE.test(lines[text_end]!)) text_end++;
		const { text: first, fields } = inline_fields(m[2]!);
		const more = dedent(lines.slice(i + 1, text_end).map((l) => l.replace(/\r$/, '').trimEnd())).filter((l) => l !== '');
		const text = [first, ...more].filter((l) => l !== '').join('\n');
		const notes = dedent(lines.slice(text_end, end).map((l) => l.replace(/\r$/, '')));
		result.push({
			line: i,
			raw: line,
			end,
			state: STATES[m[1]!]!,
			text,
			text_end,
			created: date_field(fields, 'created'),
			answered_on: date_field(fields, 'answered'),
			archived_on: date_field(fields, 'archived'),
			ask_on: date_field(fields, 'ask'),
			deadline: date_field(fields, 'deadline'),
			prayed_before: count_field(fields, 'prayed-before'),
			notes,
		});
		i = end - 1;
	}
	return result;
}

/** True if an open request's deadline is before `today`. */
export function deadline_passed(request: PrayerRequest, today: string): boolean {
	return request.state === 'open' && request.deadline !== null && request.deadline < today;
}

/** True if the request belongs to "ask": marked `[?]` or open with a passed deadline. */
export function needs_ask(request: PrayerRequest, today: string): boolean {
	return request.state === 'ask' || deadline_passed(request, today);
}

/** True if the request is prayed for: open with text and no passed deadline. */
export function is_active(request: PrayerRequest, today: string): boolean {
	return request.state === 'open' && request.text !== '' && !deadline_passed(request, today);
}

/** Since when a request is to ask about: the `ask` date, else the deadline. */
export function ask_since(request: PrayerRequest): string | null {
	return request.state === 'ask' ? request.ask_on : request.deadline;
}

/** First line of a request text, for menus, titles and one-line places. */
export function first_line(text: string): string {
	return text.split('\n', 1)[0]!;
}
