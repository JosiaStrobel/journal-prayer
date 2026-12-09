/** Calendar dates as local `YYYY-MM-DD` strings. */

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

/** Date `YYYY-MM-DD` as local text in a language, e.g. "4.12.2026" or with `options` longer. */
export function display_date(date: string, locale: string, options: Intl.DateTimeFormatOptions = {}): string {
	const [y, m, d] = date.split('-').map(Number) as [number, number, number];
	return new Date(y, m - 1, d).toLocaleDateString(locale, options);
}

/** Date `months` calendar months after `date`; the day is clamped to the month's end (31.1. + 1 → 28.2.). */
export function add_months(date: string, months: number): string {
	const m = DATE.exec(date);
	if (!m) throw new Error(`Invalid date: ${date}`);
	const year = Number(m[1]);
	const month = Number(m[2]) - 1 + months;
	const last_day = new Date(year, month + 1, 0).getDate();
	return format_date(new Date(year, month, Math.min(Number(m[3]), last_day)));
}

/** Weekday of a date, 0 = Sunday like `Date.getDay()`. */
export function weekday(date: string): number {
	const [y, m, d] = date.split('-').map(Number) as [number, number, number];
	return new Date(y, m - 1, d).getDay();
}

/** Whole days from `from` to `to` (negative if `to` is earlier), both `YYYY-MM-DD`. */
export function days_between(from: string, to: string): number {
	const utc = (date: string): number => {
		const [y, m, d] = date.split('-').map(Number) as [number, number, number];
		return Date.UTC(y, m - 1, d);
	};
	return Math.round((utc(to) - utc(from)) / 86_400_000);
}
