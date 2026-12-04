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
