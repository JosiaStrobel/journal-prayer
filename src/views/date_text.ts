/** Short dates in lists and buttons, in the user's format (setting `dateFormat`, moment.js syntax). */

import type moment_type from 'moment';
import { moment } from 'obsidian';
import { DEFAULT_SETTINGS } from '../settings';
import { split_date_format, without_year } from '../shared/date_format';

// Obsidian types its `moment` export as a namespace import, which is not callable; at runtime it is the function.
const moment_fn = moment as unknown as typeof moment_type;

let format = DEFAULT_SETTINGS.dateFormat;

/** Set the format used by `short_date`; called when settings are loaded or saved. */
export function set_date_format(value: string): void {
	format = value;
}

/** Date `YYYY-MM-DD` in the short format, e.g. "Mo 03.12.26"; weekday and month names follow Obsidian's language. */
export function short_date(date: string): string {
	return moment_fn(date, 'YYYY-MM-DD').format(format);
}

/** Like `short_date` without the year, e.g. "Mo 03.12." (dates close to each other). */
export function short_date_no_year(date: string): string {
	return moment_fn(date, 'YYYY-MM-DD').format(without_year(format));
}

/** Date `YYYY-MM-DD` in a given moment.js format; names follow Obsidian's language. */
export function format_date_as(date: string, date_format: string): string {
	return moment_fn(date, 'YYYY-MM-DD').format(date_format);
}

/** All values a name token can take: 7 weekdays (from a Monday) or 12 months. */
function name_variants(kind: 'weekday' | 'month', token: string): string[] {
	const start = moment_fn('2024-01-01', 'YYYY-MM-DD');
	const count = kind === 'weekday' ? 7 : 12;
	return Array.from({ length: count }, (_, i) => start.clone().add(i, kind === 'weekday' ? 'days' : 'months').format(token));
}

/**
 * Render a short date (or one in `date_format`) into `el` so that dates in a list line up: weekday and
 * month names take the width of the widest name (all names stacked invisibly in one grid cell),
 * digits are tabular (CSS).
 */
export function render_short_date(el: HTMLElement, date: string, date_format = format): void {
	const value = moment_fn(date, 'YYYY-MM-DD');
	el.addClass('journal-prayer-date');
	el.setAttr('aria-label', value.format(date_format));
	for (const part of split_date_format(date_format)) {
		const text = value.format(part.format);
		if (part.kind === 'plain') {
			el.appendText(text);
			continue;
		}
		const cell = el.createSpan({ cls: 'journal-prayer-date-name' });
		cell.createSpan({ text });
		for (const other of name_variants(part.kind, part.format)) {
			if (other !== text) cell.createSpan({ cls: 'journal-prayer-date-ghost', text: other, attr: { 'aria-hidden': 'true' } });
		}
	}
}

/** First weekday of the week in Obsidian's language, 0 = Sunday. */
export function week_start(): number {
	return moment_fn.localeData().firstDayOfWeek();
}

/** Short weekday names from the first weekday of the week, e.g. "Mo" … "So". */
export function weekday_names(): string[] {
	return moment_fn.weekdaysMin(true);
}

/** Name of a month `YYYY-MM`, e.g. "Dezember" or with the year "Dezember 2026". */
export function month_name(month: string, with_year = false): string {
	return moment_fn(month, 'YYYY-MM').format(with_year ? 'MMMM YYYY' : 'MMMM');
}

/** Long date `YYYY-MM-DD` for labels, e.g. "Montag, 7. Dezember 2026". */
export function long_date(date: string): string {
	return moment_fn(date, 'YYYY-MM-DD').format('dddd, LL');
}
