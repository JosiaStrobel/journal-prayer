/** Journal paths and dates: `<folder>/<YYYY>/<YYYY-MM-DD>.md`, dates as local `YYYY-MM-DD`. */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar date of a Date as `YYYY-MM-DD`. */
export function format_date(date: Date): string {
	const pad = (n: number): string => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** True for a real calendar date in `YYYY-MM-DD` form. */
export function is_date(value: string): boolean {
	const m = DATE.exec(value);
	if (!m) return false;
	const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
	return format_date(date) === value;
}

/** Date `days` days after `date` (negative for earlier), both `YYYY-MM-DD`. */
export function add_days(date: string, days: number): string {
	const m = DATE.exec(date);
	if (!m) throw new Error(`Invalid date: ${date}`);
	return format_date(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
}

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

/** Date `YYYY-MM-DD` as local text in a language, e.g. "4.12.2026" or with `options` longer. */
export function display_date(date: string, locale: string, options: Intl.DateTimeFormatOptions = {}): string {
	const [y, m, d] = date.split('-').map(Number) as [number, number, number];
	return new Date(y, m - 1, d).toLocaleDateString(locale, options);
}
