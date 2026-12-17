/** Split a moment.js format into plain parts and name tokens (weekday, month) of varying width. */

/** One part of a format: `name` parts are weekday or month names, `plain` the rest. */
export interface FormatPart {
	kind: 'plain' | 'weekday' | 'month';
	format: string;
}

// Escaped text first, then name tokens (longest first), then any other character.
const TOKEN = /\[[^\]]*\]|dddd|ddd|dd|MMMM|MMM|[\s\S]/g;

/** Parts of `format` in order; adjacent plain characters are merged. */
export function split_date_format(format: string): FormatPart[] {
	const parts: FormatPart[] = [];
	for (const token of format.match(TOKEN) ?? []) {
		const kind = /^d{2,4}$/.test(token) ? 'weekday' : /^M{3,4}$/.test(token) ? 'month' : 'plain';
		const last = parts[parts.length - 1];
		if (kind === 'plain' && last?.kind === 'plain') last.format += token;
		else parts.push({ kind, format: token });
	}
	return parts;
}

// Escaped text, year tokens, any other character.
const YEAR_TOKEN = /\[[^\]]*\]|Y+|[\s\S]/g;
/** Separators removed together with a year; a dot stays (`15.12.` in German). */
const YEAR_SEPARATOR = /^[\s,/-]$/;

/** `format` without the year and its separator, e.g. `dd DD.MM.YY` → `dd DD.MM.`, `YYYY-MM-DD` → `MM-DD`. */
export function without_year(format: string): string {
	const tokens = format.match(YEAR_TOKEN) ?? [];
	const out: string[] = [];
	for (let i = 0; i < tokens.length; i++) {
		if (!/^Y+$/.test(tokens[i] as string)) {
			out.push(tokens[i] as string);
			continue;
		}
		if (out.length > 0) {
			while (out.length > 0 && YEAR_SEPARATOR.test(out[out.length - 1] as string)) out.pop();
		} else {
			// Leading year: drop the separators after it instead.
			while (i + 1 < tokens.length && /^[\s,./-]$/.test(tokens[i + 1] as string)) i++;
		}
	}
	return out.join('');
}
