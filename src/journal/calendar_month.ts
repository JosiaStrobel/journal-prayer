/** Calendar months of the journal overview: small months of the year overview and the large month grid. */

import { setIcon } from 'obsidian';
import type { SectionDef } from '../settings';
import { long_date, month_name, week_start, weekday_names } from '../views/date_text';
import { on_press } from '../views/press';
import { type MonthKey, month_weeks } from './calendar';
import { type JournalEntry, section_ids } from './entry';
import { section_icon } from '../views/icons';
import type { DayMarks, EventColor } from './events';

/** Section whose days get a dot. */
const DOT_SECTION = 'dream';

/** What the months need from the calendar tab. */
export interface MonthContext {
	entries: ReadonlyMap<string, JournalEntry>;
	today: string;
	sections: readonly SectionDef[];
	/** Day of the month chosen in the filter; other days are dimmed. */
	day: number | null;
	/** Tap on a day that has an entry or is not in the future. */
	tap(date: string): void;
	/** Hold or right click on any day (also future ones, e.g. to plan an event). */
	hold(date: string, cell: HTMLElement): void;
	/** Event marks of a day. */
	marks(date: string): DayMarks;
	/** Color of an event's bar, by its path. */
	color(path: string): EventColor;
}

/** Small month with its name (tap = large month grid) and marked days. */
export function render_small_month(el: HTMLElement, month: MonthKey, ctx: MonthContext, open_month: (month: MonthKey) => void): void {
	const box = el.createDiv({ cls: 'journal-prayer-cal-small', attr: { 'data-month': month } });
	const title = box.createEl('button', { cls: 'journal-prayer-cal-small-title', text: month_name(month) });
	title.addEventListener('click', () => open_month(month));
	render_grid(box, month, ctx, false);
}

/** Large month grid: day numbers with the icons of the sections. */
export function render_large_month(el: HTMLElement, month: MonthKey, ctx: MonthContext): void {
	render_grid(el.createDiv({ cls: 'journal-prayer-cal-large' }), month, ctx, true);
}

/** Weekday names and the days of a month; one press handler for the whole grid. */
function render_grid(el: HTMLElement, month: MonthKey, ctx: MonthContext, large: boolean): void {
	const grid = el.createDiv({ cls: 'journal-prayer-cal-grid' });
	for (const name of weekday_names()) grid.createDiv({ cls: 'journal-prayer-cal-weekday', text: large ? name : name.slice(0, 1) });
	for (const date of month_weeks(month, week_start()).flat()) {
		if (date === null) grid.createDiv({ cls: 'journal-prayer-cal-day is-empty' });
		else render_day(grid, date, ctx, large);
	}
	on_press(
		grid,
		(at) => {
			const cell = day_at(grid, at.x, at.y);
			if (cell?.hasClass('is-open')) ctx.tap(cell.dataset.date ?? '');
		},
		(at) => {
			const cell = day_at(grid, at.x, at.y);
			if (cell) ctx.hold(cell.dataset.date ?? '', cell);
		},
	);
}

/** One day: number, marked if it has an entry; the large grid also shows section icons. */
function render_day(grid: HTMLElement, date: string, ctx: MonthContext, large: boolean): void {
	const entry = ctx.entries.get(date);
	const present = entry ? section_ids(entry) : [];
	const cell = grid.createDiv({ cls: 'journal-prayer-cal-day', attr: { 'data-date': date, 'aria-label': long_date(date) } });
	cell.toggleClass('has-entry', entry !== undefined);
	cell.toggleClass('has-dot', present.includes(DOT_SECTION));
	cell.toggleClass('is-today', date === ctx.today);
	cell.toggleClass('is-open', entry !== undefined || date <= ctx.today);
	cell.toggleClass('is-dimmed', ctx.day !== null && Number(date.slice(8)) !== ctx.day);
	cell.createSpan({ cls: 'journal-prayer-cal-number', text: String(Number(date.slice(8))) });
	render_marks(cell, ctx.marks(date), ctx);
	if (!large || !entry) return;
	const icons = cell.createDiv({ cls: 'journal-prayer-cal-icons' });
	for (const def of ctx.sections.filter((d) => present.includes(d.id))) {
		setIcon(icons.createSpan({ cls: `journal-prayer-entry-icon is-${def.id}` }), section_icon(def.id));
	}
}

/**
 * Event marks of a day: colored bars of short events (at the edges of small cells), a faint edge on the first (left) and last
 * (right) day of long events; the event names extend the cell's label.
 */
function render_marks(cell: HTMLElement, marks: DayMarks, ctx: MonthContext): void {
	cell.toggleClass('has-event', marks.all.length > 0);
	cell.toggleClass('is-event-start', marks.starts);
	cell.toggleClass('is-event-end', marks.ends);
	if (marks.all.length > 0) cell.setAttr('aria-label', `${cell.getAttr('aria-label') ?? ''} · ${marks.all.map((e) => e.name).join(', ')}`);
	if (marks.bars.length === 0) return;
	const bars = cell.createDiv({ cls: 'journal-prayer-cal-bars' });
	// Small months: first bar at the bottom, then left and right, so the number stays free.
	marks.bars.forEach((event, i) => bars.createDiv({ cls: `journal-prayer-cal-bar is-${ctx.color(event.path)} is-pos-${i}` }));
	cell.addClass('has-bars');
}

/** Day cell of the grid at a screen position. */
function day_at(grid: HTMLElement, x: number, y: number): HTMLElement | null {
	const hit = grid.ownerDocument.elementFromPoint(x, y)?.closest<HTMLElement>('.journal-prayer-cal-day[data-date]');
	return hit && grid.contains(hit) ? hit : null;
}
