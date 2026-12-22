/** Tab "Calendar" of the journal overview: year overview, large month grid and "On this day". */

import { DropdownComponent, Keymap, Platform, setIcon } from 'obsidian';
import { t } from '../i18n';
import { add_days, add_months, format_date } from '../shared/dates';
import type { AnchorPopup } from '../views/anchor_popup';
import { month_name } from '../views/date_text';
import { LongPressLabels } from '../views/long_press_labels';
import {
	type CalendarFilter,
	calendar_years,
	count_by_year,
	filter_active,
	filter_months,
	type MonthKey,
	month_of,
	on_this_day,
	shift_month,
} from './calendar';
import { type MonthContext, render_large_month, render_small_month } from './calendar_month';
import type { JournalEntry } from './entry';
import { type CardContext, open_entry, render_entry_card } from './entry_card';
import { event_line_links } from './event_line';
import { day_marks, EVENT_COLORS, event_colors, event_span, type JournalEvent, long_events_in } from './events';
import { type LineLink, render_log_line } from './log_line';
import { event_icon, first_icon } from '../views/icons';
import { ask_new_event } from './new_event';

/** Calendar settings kept per device. */
export interface CalendarState {
	mode: 'year' | 'month';
	on_this_day_open: boolean;
}

/** What the calendar needs from the view. */
export interface CalendarHost {
	show_on_this_day(): boolean;
	/** Redraw the whole view (its tab bar is hidden in the month grid). */
	redraw(): void;
	/** Sticky head of the view, for the filter row and the month bar. */
	head(): HTMLElement | null;
	/** Icon button of another tab, for the month bar. */
	add_tab_button(bar: HTMLElement, tab: 'timeline' | 'search', labels: LongPressLabels | null): void;
	/** Button "+" for a new entry, for the month bar. */
	add_new_button(bar: HTMLElement, labels: LongPressLabels | null): void;
	/** All events, sorted by start. */
	events(): readonly JournalEvent[];
}

/** Years drawn at once in the year overview. */
const YEARS_PER_PAGE = 2;

/** Distance from the top of the content at which older years are drawn, in px. */
const MORE_MARGIN_PX = 800;

/**
 * Year overview (oldest year at the top, opens at the current month; older years are drawn when
 * scrolling up) or month grid; switching redraws only this tab.
 */
export class CalendarTab {
	private month: MonthKey = month_of(format_date(new Date()));
	private entries: readonly JournalEntry[] = [];
	private by_date = new Map<string, JournalEntry>();
	private counts = new Map<number, number>();
	private root: HTMLElement | null = null;
	private today = '';
	/** Chosen year, month and day; only while the view is open. */
	private readonly filter: CalendarFilter = { year: null, month: null, day: null };
	/** Years of the overview that match the filter, oldest first. */
	private years: number[] = [];
	/** Index in `years` of the first year drawn; the years after it are drawn too. */
	private first = 0;
	private years_el: HTMLElement | null = null;
	/** Filter row or month bar drawn into the view's head. */
	private head_el: HTMLElement | null = null;
	/** Scroll to `month` (or to the top with a filter) at the next `place()`. */
	private pending = false;

	constructor(
		private readonly ctx: CardContext,
		private readonly state: CalendarState,
		private readonly save: () => void,
		private readonly scroller: HTMLElement,
		private readonly popup: AnchorPopup,
		private readonly host: CalendarHost,
	) {}

	/** Draw the tab; `keep` = number of newest years to draw at least (redraw after a change). */
	render(el: HTMLElement, entries: readonly JournalEntry[], keep = 0): void {
		this.entries = entries;
		this.by_date = new Map(entries.map((e) => [e.date, e]));
		this.counts = count_by_year(entries.map((e) => e.date));
		this.root = el.createDiv({ cls: 'journal-prayer-calendar' });
		if (keep === 0 && this.state.mode === 'year') this.pending = true;
		this.draw(keep);
	}

	/** Number of years drawn (counted from the newest). */
	get count(): number {
		return this.years_el ? this.years.length - this.first : 0;
	}

	/** Nothing to draw below: the newest year is always drawn. */
	more(): boolean {
		return false;
	}

	/** After drawing: scroll to the month shown last (or to the top with a filter). */
	place(): void {
		if (!this.pending || !this.years_el) return;
		this.pending = false;
		if (filter_active(this.filter)) {
			this.scroller.scrollTop = 0;
			return;
		}
		this.root?.querySelector(`[data-month="${this.month}"]`)?.scrollIntoView({ block: 'center' });
	}

	/** Draw older years while the top of the content is near; keeps what is on screen in place. */
	fill_above(): void {
		const el = this.scroller;
		while (this.years_el && this.first > 0 && el.clientHeight > 0 && el.scrollTop < MORE_MARGIN_PX) {
			const anchor = this.years_el.firstElementChild;
			const before = anchor?.getBoundingClientRect().top ?? 0;
			const start = Math.max(0, this.first - YEARS_PER_PAGE);
			for (let i = this.first - 1; i >= start; i--) this.render_year(this.years[i]!, true);
			this.first = start;
			// Compensate the added height unless the browser's scroll anchoring did it already.
			el.scrollTop += (anchor?.getBoundingClientRect().top ?? 0) - before;
		}
	}

	private draw(keep = 0): void {
		const root = this.root;
		if (!root) return;
		this.popup.close();
		root.empty();
		this.today = format_date(new Date());
		if (this.host.show_on_this_day()) this.render_on_this_day(root);
		this.years_el = null;
		this.head_el?.remove();
		this.head_el = null;
		if (this.state.mode === 'month') this.render_month_view(root);
		else this.render_years(root, keep);
	}

	/** Filter row and the newest years (at least `keep`, and the year of `month` when placing). */
	private render_years(el: HTMLElement, keep: number): void {
		const all = calendar_years([...this.by_date.keys()], this.today);
		this.render_filter(this.host.head() ?? el, all);
		this.years = all.filter((year) => filter_months(year, this.filter).length > 0);
		this.years_el = el.createDiv({ cls: 'journal-prayer-cal-years' });
		if (this.years.length === 0) {
			this.years_el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.calendar_no_match') });
			return;
		}
		let count = Math.max(keep, YEARS_PER_PAGE);
		if (filter_active(this.filter)) count = this.years.length;
		const month_index = this.years.indexOf(Number(this.month.slice(0, 4)));
		if (this.pending && month_index >= 0) count = Math.max(count, this.years.length - month_index);
		this.first = Math.max(0, this.years.length - count);
		for (let i = this.first; i < this.years.length; i++) this.render_year(this.years[i]!, false);
	}

	/** Sticky row with year, month and day dropdowns (empty = any) and a button to clear them. */
	private render_filter(el: HTMLElement, years: readonly number[]): void {
		const row = el.createDiv({ cls: 'journal-prayer-cal-filter' });
		this.head_el = row;
		const add = (key: keyof CalendarFilter, placeholder: string, options: [number, string][]): void => {
			const dropdown = new DropdownComponent(row.createDiv({ cls: 'journal-prayer-cal-filter-field' })).addOption('', placeholder);
			for (const [value, text] of options) dropdown.addOption(String(value), text);
			dropdown.setValue(this.filter[key] === null ? '' : String(this.filter[key]));
			dropdown.selectEl.toggleClass('is-set', this.filter[key] !== null);
			dropdown.onChange((value) => {
				this.filter[key] = value === '' ? null : Number(value);
				this.redraw_filtered();
			});
		};
		add('year', t('journal.view.filter_year'), years.map((y) => [y, String(y)]));
		const months: [number, string][] = [];
		for (let m = 1; m <= 12; m++) months.push([m, month_name(`2000-${String(m).padStart(2, '0')}`)]);
		add('month', t('journal.view.filter_month'), months);
		const days: [number, string][] = [];
		for (let d = 1; d <= 31; d++) days.push([d, String(d)]);
		add('day', t('journal.view.filter_day'), days);
		// Slot below the tab bar's "+" (kept empty without a filter, so the fields line up with the tabs).
		const slot = row.createDiv({ cls: 'journal-prayer-cal-filter-end' });
		if (!filter_active(this.filter)) return;
		const clear = slot.createEl('button', { cls: 'clickable-icon journal-prayer-cal-filter-clear', attr: { 'aria-label': t('journal.view.filter_clear') } });
		setIcon(clear, 'x');
		clear.addEventListener('click', () => {
			this.filter.year = this.filter.month = this.filter.day = null;
			this.redraw_filtered();
		});
	}

	/** Redraw after a filter change and scroll to the matching years. */
	private redraw_filtered(): void {
		this.pending = true;
		this.draw();
		this.place();
	}

	/** Collapsible "On this day": entries of today's date in earlier years. */
	private render_on_this_day(el: HTMLElement): void {
		const found = on_this_day(this.entries, this.today);
		const section = el.createDiv({ cls: 'journal-prayer-section journal-prayer-on-this-day' });
		section.toggleClass('is-collapsed', !this.state.on_this_day_open);
		const heading = section.createEl('button', { cls: 'journal-prayer-section-heading' });
		setIcon(heading.createSpan({ cls: 'journal-prayer-section-chevron' }), 'chevron-down');
		heading.createSpan({ text: t('journal.view.on_this_day', { count: found.length }) });
		heading.addEventListener('click', () => {
			this.state.on_this_day_open = !this.state.on_this_day_open;
			section.toggleClass('is-collapsed', !this.state.on_this_day_open);
			this.save();
		});
		const body = section.createDiv({ cls: 'journal-prayer-section-body' });
		if (found.length === 0) body.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.on_this_day_none') });
		for (const entry of found) render_entry_card(body, entry, this.ctx);
	}

	/** One year (at the top or the bottom): heading, its matching small months and the number of entries. */
	private render_year(year: number, at_top: boolean): void {
		if (!this.years_el) return;
		// Alternating marks by the year number (stays the same when older years are added above).
		const el = createDiv({ cls: `journal-prayer-cal-year-box ${year % 2 === 0 ? 'is-even' : 'is-odd'}` });
		if (at_top) this.years_el.prepend(el);
		else this.years_el.appendChild(el);
		// Only the year in the heading: it stays pinned below the view's head while its year is in view.
		const heading = el.createEl('h4', { cls: 'journal-prayer-list-heading journal-prayer-cal-year' });
		heading.createSpan({ cls: 'journal-prayer-cal-year-label', text: String(year) });
		const months = el.createDiv({ cls: 'journal-prayer-cal-months' });
		const ctx = this.month_context();
		for (const month of filter_months(year, this.filter)) render_small_month(months, month, ctx, (m) => this.open_month(m));
		el.createDiv({ cls: 'journal-prayer-cal-year-count', text: this.count_text(this.counts.get(year) ?? 0) });
	}

	/**
	 * Bar in place of the view's tab bar (timeline, year overview, previous, month name, next, today,
	 * search, new entry), then the large grid. On mobile, holding an icon shows its label.
	 */
	private render_month_view(el: HTMLElement): void {
		const nav = (this.host.head() ?? el).createDiv({ cls: 'journal-prayer-cal-nav' });
		this.head_el = nav;
		const labels = Platform.isMobile ? new LongPressLabels(nav, 'button[aria-label]') : null;
		const button = (cls: string, label: string, action: () => void): HTMLElement => {
			const b = nav.createEl('button', { cls, attr: { 'aria-label': label } });
			b.addEventListener('click', () => {
				if (!labels?.consume_click()) action();
			});
			return b;
		};
		const icon = (name: string, label: string, action: () => void, cls = ''): void => {
			setIcon(button(`journal-prayer-cal-nav-button ${cls}`, label, action), name);
		};
		this.host.add_tab_button(nav, 'timeline', labels);
		icon('layout-grid', t('journal.view.year_view'), () => this.open_year(), 'is-year');
		icon('chevron-left', t('journal.view.prev_month'), () => this.show_month(shift_month(this.month, -1)));
		const title = button('journal-prayer-cal-nav-title', t('journal.view.year_view'), () => this.open_year());
		title.setText(month_name(this.month, true));
		icon('chevron-right', t('journal.view.next_month'), () => this.show_month(shift_month(this.month, 1)));
		button('journal-prayer-cal-nav-today', t('journal.view.this_month'), () => this.show_month(month_of(this.today))).setText(
			t('journal.view.today'),
		);
		this.host.add_tab_button(nav, 'search', labels);
		this.host.add_new_button(nav, labels);
		this.render_long_events(el);
		render_large_month(el, this.month, this.month_context());
		const count = [...this.by_date.keys()].filter((date) => month_of(date) === this.month).length;
		el.createDiv({ cls: 'journal-prayer-cal-month-count', text: this.count_text(count) });
	}

	/** Line above the month grid with the long events running in the month, e.g. "Semester · Day 32–61/120". */
	private render_long_events(el: HTMLElement): void {
		const from = `${this.month}-01`;
		const to = add_days(add_months(from, 1), -1);
		const icon = event_icon();
		const links: LineLink[] = [];
		for (const event of long_events_in(this.host.events(), from, to)) {
			const span = event_span(event, from, to);
			if (!span) continue;
			const days = span.first === span.last ? String(span.first) : `${span.first}–${span.last}`;
			links.push({
				text: event.name,
				path: event.path,
				icon,
				cls: 'is-event',
				note: t('events.day_range', { days, total: span.total }),
				aria: t('events.open'),
			});
		}
		if (links.length === 0) return;
		render_log_line(el, links, (path, event) => this.open_link(path, event)).addClass('journal-prayer-cal-events');
	}

	/** Open a link of the calendar like tapping a day: in a new tab (split with modifier). */
	private open_link(path: string, event: MouseEvent): void {
		this.popup.close();
		void this.ctx.journal.open_path(path, this.ctx.app.workspace.getLeaf(Keymap.isModEvent(event) ? 'split' : 'tab'));
	}

	private count_text(count: number): string {
		return count === 1 ? t('journal.view.result_count_one') : t('journal.view.result_count', { count });
	}

	private month_context(): MonthContext {
		const colors = event_colors(this.host.events());
		return {
			entries: this.by_date,
			today: this.today,
			sections: this.ctx.sections,
			day: this.state.mode === 'year' ? this.filter.day : null,
			tap: (date) => void open_entry(this.ctx, date),
			hold: (date, cell) => this.show_day(date, cell),
			marks: (date) => day_marks(this.host.events(), date),
			color: (path) => colors.get(path) ?? EVENT_COLORS[0],
		};
	}

	/** Field below a day: card of its entry, links to its events and day logs, and "New event …" from that day. */
	private show_day(date: string, cell: HTMLElement): void {
		const entry = this.by_date.get(date);
		const links: LineLink[] = [
			...event_line_links(day_marks(this.host.events(), date).all, date),
			...this.ctx.journal.day_logs(date).map((log) => ({ text: log.label, path: log.path })),
			{
				text: t('new_entry.new_event'),
				path: '',
				icon: first_icon('calendar-plus', 'plus'),
				cls: 'is-new-event',
				action: () => {
					this.popup.close();
					ask_new_event(this.ctx.app, this.ctx.journal, () => this.ctx.app.workspace.getLeaf('tab'), date);
				},
			},
		];
		this.popup.show(cell, (el) => {
			el.toggleClass('is-logs-only', !entry);
			if (entry) render_entry_card(el, entry, this.ctx);
			if (links.length > 0) render_log_line(el, links, (path, event) => this.open_link(path, event));
		});
	}

	/** Show the month of `date` at the next draw (month grid or year overview at that month), without filter. */
	show_date(date: string): void {
		this.month = month_of(date);
		this.filter.year = this.filter.month = this.filter.day = null;
		this.pending = true;
	}

	/** Large grid of a month, from the year overview. */
	private open_month(month: MonthKey): void {
		this.state.mode = 'month';
		this.save();
		this.month = month;
		this.host.redraw();
		this.scroller.scrollTop = 0;
	}

	private show_month(month: MonthKey): void {
		this.month = month;
		this.draw();
	}

	/** Back to the year overview, at the month shown last. */
	private open_year(): void {
		this.state.mode = 'year';
		this.save();
		this.pending = true;
		this.host.redraw();
	}
}
