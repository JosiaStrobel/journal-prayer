/** Calendar of the journal overview: month grids, years to show and "On this day" (no Obsidian). */

import { format_date } from '../shared/dates';

/** Month as `YYYY-MM`. */
export type MonthKey = string;

/** Month of a date `YYYY-MM-DD`. */
export function month_of(date: string): MonthKey {
	return date.slice(0, 7);
}

/** Month `months` months after `month` (negative for earlier). */
export function shift_month(month: MonthKey, months: number): MonthKey {
	const [y, m] = month.split('-').map(Number) as [number, number];
	return format_date(new Date(y, m - 1 + months, 1)).slice(0, 7);
}

/**
 * Weeks of a month as rows of 7 cells: the date `YYYY-MM-DD`, or null before the first and after the
 * last day. `week_start` is the first weekday of a row, 0 = Sunday … 6 = Saturday.
 */
export function month_weeks(month: MonthKey, week_start: number): (string | null)[][] {
	const [y, m] = month.split('-').map(Number) as [number, number];
	const days = new Date(y, m, 0).getDate();
	const lead = (new Date(y, m - 1, 1).getDay() - week_start + 7) % 7;
	const cells: (string | null)[] = Array<null>(lead).fill(null);
	for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
	while (cells.length % 7 !== 0) cells.push(null);
	const weeks: (string | null)[][] = [];
	for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
	return weeks;
}

/** Years to show, newest first: from today's year (or a later entry) down to the oldest entry. */
export function calendar_years(dates: readonly string[], today: string): number[] {
	let newest = Number(today.slice(0, 4));
	let oldest = newest;
	for (const date of dates) {
		const year = Number(date.slice(0, 4));
		if (year > newest) newest = year;
		if (year < oldest) oldest = year;
	}
	const years: number[] = [];
	for (let year = newest; year >= oldest; year--) years.push(year);
	return years;
}

/** Number of entries per year. */
export function count_by_year(dates: readonly string[]): Map<number, number> {
	const counts = new Map<number, number>();
	for (const date of dates) {
		const year = Number(date.slice(0, 4));
		counts.set(year, (counts.get(year) ?? 0) + 1);
	}
	return counts;
}

/** Entries on the same day and month as `today` in earlier years, newest first. */
export function on_this_day<T extends { date: string }>(entries: readonly T[], today: string): T[] {
	const day = today.slice(4);
	return entries
		.filter((e) => e.date.slice(4) === day && e.date < today)
		.sort((a, b) => (a.date < b.date ? 1 : -1));
}
