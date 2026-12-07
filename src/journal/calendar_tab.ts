/** Tab "Calendar" of the journal overview: year overview, large month grid and "On this day". */

import { Platform, setIcon } from 'obsidian';
import { t } from '../i18n';
import { format_date } from '../shared/dates';
import type { AnchorPopup } from '../views/anchor_popup';
import { month_name } from '../views/date_text';
import { LongPressLabels } from '../views/long_press_labels';
import { PagedList } from '../views/paged_list';
import { calendar_years, count_by_year, type MonthKey, month_of, on_this_day, shift_month } from './calendar';
import { type MonthContext, render_large_month, render_small_month } from './calendar_month';
import type { JournalEntry } from './entry';
import { type CardContext, open_entry, render_entry_card } from './entry_card';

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
	/** Icon button of another tab, for the month bar. */
	add_tab_button(bar: HTMLElement, tab: 'timeline' | 'search', labels: LongPressLabels | null): void;
	/** Button "+" for a new entry, for the month bar. */
	add_new_button(bar: HTMLElement, labels: LongPressLabels | null): void;
}

/** Years drawn at once in the year overview. */
const YEARS_PER_PAGE = 2;

/** Year overview or month grid; switching redraws only this tab. */
export class CalendarTab {
	private readonly years: PagedList<number>;
	private month: MonthKey = month_of(format_date(new Date()));
	private entries: readonly JournalEntry[] = [];
	private by_date = new Map<string, JournalEntry>();
	private counts = new Map<number, number>();
	private root: HTMLElement | null = null;
	private today = '';
	/** Years to draw at least on the next render (back to the year overview). */
	private keep_next = 0;

	constructor(
		private readonly ctx: CardContext,
		private readonly state: CalendarState,
		private readonly save: () => void,
		private readonly scroller: HTMLElement,
		private readonly popup: AnchorPopup,
		private readonly host: CalendarHost,
	) {
		this.years = new PagedList((el, year) => this.render_year(el, year), YEARS_PER_PAGE);
	}

	/** Draw the tab; `keep` = number of years to draw at least (redraw after a change). */
	render(el: HTMLElement, entries: readonly JournalEntry[], keep = 0): void {
		this.entries = entries;
		this.by_date = new Map(entries.map((e) => [e.date, e]));
		this.counts = count_by_year(entries.map((e) => e.date));
		this.root = el.createDiv({ cls: 'journal-prayer-calendar' });
		this.draw(Math.max(keep, this.keep_next));
		this.keep_next = 0;
	}

	/** Number of years drawn. */
	get count(): number {
		return this.state.mode === 'year' ? this.years.count : 0;
	}

	/** Draw the next years; false if there are no more. */
	more(): boolean {
		return this.state.mode === 'year' && this.years.more();
	}

	private draw(keep = 0): void {
		const root = this.root;
		if (!root) return;
		this.popup.close();
		root.empty();
		this.today = format_date(new Date());
		if (this.host.show_on_this_day()) this.render_on_this_day(root);
		if (this.state.mode === 'month') {
			this.years.reset();
			this.render_month_view(root);
		} else {
			this.years.render(root.createDiv(), calendar_years([...this.by_date.keys()], this.today), keep);
		}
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

	/** One year: heading with the number of entries, then its twelve small months. */
	private render_year(el: HTMLElement, year: number): void {
		const heading = el.createEl('h4', { cls: 'journal-prayer-list-heading journal-prayer-cal-year', text: String(year) });
		const count = this.counts.get(year) ?? 0;
		heading.createSpan({ cls: 'journal-prayer-cal-year-count', text: this.count_text(count) });
		const months = el.createDiv({ cls: 'journal-prayer-cal-months' });
		const ctx = this.month_context();
		for (let m = 1; m <= 12; m++) {
			render_small_month(months, `${year}-${String(m).padStart(2, '0')}`, ctx, (month) => this.open_month(month));
		}
	}

	/**
	 * Bar in place of the view's tab bar (timeline, year overview, previous, month name, next, today,
	 * search, new entry), then the large grid. On mobile, holding an icon shows its label.
	 */
	private render_month_view(el: HTMLElement): void {
		const nav = el.createDiv({ cls: 'journal-prayer-cal-nav' });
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
		render_large_month(el, this.month, this.month_context());
		const count = [...this.by_date.keys()].filter((date) => month_of(date) === this.month).length;
		el.createDiv({ cls: 'journal-prayer-cal-month-count', text: this.count_text(count) });
	}

	private count_text(count: number): string {
		return count === 1 ? t('journal.view.result_count_one') : t('journal.view.result_count', { count });
	}

	private month_context(): MonthContext {
		return {
			entries: this.by_date,
			today: this.today,
			sections: this.ctx.sections,
			tap: (date) => void open_entry(this.ctx, date),
			hold: (date, cell) => {
				const entry = this.by_date.get(date);
				if (entry) this.popup.show(cell, (el) => render_entry_card(el, entry, this.ctx));
			},
		};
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
		const years = calendar_years([...this.by_date.keys()], format_date(new Date()));
		this.keep_next = years.indexOf(Number(this.month.slice(0, 4))) + 1;
		this.host.redraw();
		this.root?.querySelector(`[data-month="${this.month}"]`)?.scrollIntoView({ block: 'center' });
	}
}
