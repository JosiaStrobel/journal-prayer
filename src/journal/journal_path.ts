/** Journal paths: `<folder>/<YYYY>/<YYYY-MM-DD>.md`. */

import { is_date } from '../shared/dates';

export { add_days, display_date, format_date, is_date } from '../shared/dates';

/** Vault path of the journal note for a date. */
export function journal_path(folder: string, date: string): string {
	return `${folder}/${date.slice(0, 4)}/${date}.md`;
}

/** Date of a journal note path, or null if the path is not a journal note in `folder`. */
export function journal_date(folder: string, path: string): string | null {
	const prefix = `${folder}/`;
	if (!path.startsWith(prefix)) return null;
	const parts = path.slice(prefix.length).split('/');
	if (parts.length !== 2) return null;
	const [year, name] = parts as [string, string];
	const date = name.endsWith('.md') ? name.slice(0, -3) : '';
	return is_date(date) && date.startsWith(`${year}-`) ? date : null;
}

/** Neighbouring entries of a date in an ascending list of dates; the date itself need not be in it. */
export function adjacent_dates(dates: readonly string[], date: string): { prev: string | null; next: string | null } {
	let lo = 0;
	let hi = dates.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if ((dates[mid] as string) < date) lo = mid + 1;
		else hi = mid;
	}
	const next_index = dates[lo] === date ? lo + 1 : lo;
	return { prev: dates[lo - 1] ?? null, next: dates[next_index] ?? null };
}

/** Wiki link to `path` without `.md`, shown as `text` (characters that would break the link removed). */
export function journal_wikilink(path: string, text: string): string {
	const target = path.replace(/\.md$/i, '');
	const shown = text.replace(/[[\]|]/g, '').trim();
	return shown === '' ? `[[${target}]]` : `[[${target}|${shown}]]`;
}
