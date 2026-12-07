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
