import { body_start } from '../shared/frontmatter';

/** A prayer request: a top-level task line with inline fields, plus indented note lines below. */
export interface PrayerRequest {
	/** Line of the task. */
	line: number;
	/** Task line as written (without `\r`), to check it before writing. */
	raw: string;
	/** First line after the request and its notes. */
	end: number;
	answered: boolean;
	/** Text without inline fields. */
	text: string;
	/** Date `YYYY-MM-DD` from `[created:: …]`, or null. */
	created: string | null;
	/** Date `YYYY-MM-DD` from `[answered:: …]`, or null. */
	answered_on: string | null;
	/** Indented lines below the task, without the common indentation. */
	notes: string[];
}

const TASK = /^[-*+][ \t]+\[([ xX])\][ \t]?(.*)$/;
const FIELD = /\[([a-z][a-z0-9-]*)::[ \t]*([^\]]*?)[ \t]*\]/g;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/;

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
		const { text, fields } = inline_fields(m[2]!);
		const notes = dedent(lines.slice(i + 1, end).map((l) => l.replace(/\r$/, '')));
		result.push({
			line: i,
			raw: line,
			end,
			answered: m[1] !== ' ',
			text,
			created: date_field(fields, 'created'),
			answered_on: date_field(fields, 'answered'),
			notes,
		});
		i = end - 1;
	}
	return result;
}
