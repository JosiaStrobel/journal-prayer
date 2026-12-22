/** Tab "Search" of the journal overview: full text, section and period filters, hits by year, similar entries. */

import { debounce, DropdownComponent, Platform, SearchComponent, setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';
import { format_date } from '../shared/dates';
import { PagedList } from '../views/paged_list';
import { type CardContext, open_entry, render_entry_card } from './entry_card';
import { section_icon } from '../views/icons';
import { LongPressLabels } from '../views/long_press_labels';
import { BarFit } from './section_buttons';
import type { JournalEntry } from './entry';
import { custom_bounds, custom_period, entry_years, type Period, period_range, search_entries, type SearchHit } from './journal_search';
import { DateModal } from '../views/date_modal';
import { short_date } from '../views/date_text';
import { SIMILAR_BELOW, similar_entries } from './similar_search';

/** Filters of the search; all but `query` are kept per device. */
export interface SearchState {
	query: string;
	sections: string[];
	period: Period;
	/** Show similar entries also with many exact hits. */
	similar_always: boolean;
}

/** A hit in the list; `similar` hits are sorted in by date and marked. */
interface ListItem {
	hit: SearchHit;
	similar: boolean;
}

/** Chips whose label shows when held on mobile: all while the filter row shows icons only. */
const CHIP_LABEL_SELECTOR = '.journal-prayer-filters.is-compact .journal-prayer-chip[aria-label]';

/** Dropdown value that opens the dialog for a custom day or range. */
const CUSTOM = 'custom';

/** Delay between typing and searching. */
const SEARCH_DELAY_MS = 250;

/** Search field, filters and results; typing redraws only the results, so the field keeps its focus. */
export class SearchTab {
	private readonly list: PagedList<ListItem>;
	private entries: readonly JournalEntry[] = [];
	private results: HTMLElement | null = null;
	private input: HTMLInputElement | null = null;
	private filters: HTMLElement | null = null;
	/** The "Similar" chip, and the hint below it while few hits hide similar entries. */
	private similar_chip: HTMLButtonElement | null = null;
	private similar_hint: HTMLElement | null = null;
	/** Keeps the hint's arrow below the chip when the filter row changes. */
	private readonly hint_observer = new ResizeObserver(() => this.place_hint());
	/** Labels of the chips only while the filter row fits in one line, like the journal bar. */
	private readonly fit = new BarFit();

	constructor(
		private readonly ctx: CardContext,
		private readonly state: SearchState,
		private readonly save: () => void,
	) {
		this.list = new PagedList((el, { hit, similar }, prev) => {
			const year = hit.entry.date.slice(0, 4);
			if (prev?.hit.entry.date.slice(0, 4) !== year) {
				el.createEl('h4', { cls: 'journal-prayer-list-heading', text: year });
			}
			render_entry_card(el, hit.entry, this.ctx, hit.snippet, similar);
		});
	}

	/** Draw the tab; `keep` = number of hits to draw at least (redraw after a change). */
	render(el: HTMLElement, entries: readonly JournalEntry[], keep = 0): void {
		const refocus = this.input !== null && el.ownerDocument.activeElement === this.input;
		this.entries = entries;
		const search = new SearchComponent(el.createDiv({ cls: 'journal-prayer-search' }))
			.setPlaceholder(t('journal.view.search_placeholder'))
			.setValue(this.state.query);
		search.onChange((value) => {
			this.state.query = value;
			this.schedule_search();
		});
		this.input = search.inputEl;
		if (refocus) search.inputEl.focus();
		const filters = el.createDiv({ cls: 'journal-prayer-filters' });
		this.filters = filters;
		this.render_filters(filters);
		this.fit.watch(filters);
		this.results = el.createDiv();
		this.search(keep);
	}

	/** Draw the next page of hits; false if there is none. */
	more(): boolean {
		return this.list.more();
	}

	/** Number of hits drawn. */
	get count(): number {
		return this.list.count;
	}

	/** Cancel a pending search and stop measuring (view closes). */
	cancel(): void {
		this.schedule_search.cancel();
		this.fit.disconnect();
		this.hint_observer.disconnect();
	}

	private readonly schedule_search = debounce(() => this.search(), SEARCH_DELAY_MS, true);

	/**
	 * Section chips (multiple choice, icons and colors as in the journal bar), the "Similar" chip and
	 * the period dropdown; icons only if the row does not fit in one line.
	 */
	private render_filters(el: HTMLElement): void {
		const labels = Platform.isMobile ? new LongPressLabels(el, CHIP_LABEL_SELECTOR) : null;
		const add_chip = (cls: string, icon: string, text: string, on_click: () => void): HTMLButtonElement => {
			const chip = el.createEl('button', { cls: `journal-prayer-chip ${cls}` });
			setIcon(chip.createSpan({ cls: 'journal-prayer-chip-icon' }), icon);
			chip.createSpan({ cls: 'journal-prayer-chip-label', text });
			chip.addEventListener('click', () => {
				if (!labels?.consume_click()) on_click();
			});
			return chip;
		};
		for (const def of this.ctx.sections) {
			const chip = add_chip(`is-section-${def.id}`, section_icon(def.id), def.heading, () => {
				const on = !this.state.sections.includes(def.id);
				this.state.sections = on ? [...this.state.sections, def.id] : this.state.sections.filter((id) => id !== def.id);
				chip.toggleClass('is-active', on);
				this.save();
				this.search();
			});
			chip.setAttr('aria-label', def.heading);
			chip.toggleClass('is-active', this.state.sections.includes(def.id));
		}
		const similar = add_chip('is-similar', 'sparkles', t('journal.view.similar_chip'), () => this.toggle_similar());
		setTooltip(similar, t('journal.view.similar_chip_tooltip'));
		similar.toggleClass('is-active', this.state.similar_always);
		this.similar_chip = similar;
		this.hint_observer.disconnect();
		this.hint_observer.observe(el);
		this.hint_observer.observe(similar);
		this.render_period(el);
	}

	/**
	 * Period dropdown: fixed periods, years with entries, the chosen day or range and "Custom …",
	 * which asks for a day (second date empty) or a range.
	 */
	private render_period(el: HTMLElement): void {
		const period = new DropdownComponent(el.createDiv({ cls: 'journal-prayer-period' }))
			.addOption('all', t('journal.view.period_all'))
			.addOption('30d', t('journal.view.period_30d'))
			.addOption('12m', t('journal.view.period_12m'));
		const years = entry_years(this.entries);
		for (const year of years) period.addOption(year, year);
		// A stored year without entries falls back to "all".
		if (/^\d{4}$/.test(this.state.period) && !years.includes(this.state.period)) this.state.period = 'all';
		const bounds = custom_bounds(this.state.period);
		if (bounds) {
			const text = bounds.from === bounds.to ? short_date(bounds.from) : `${short_date(bounds.from)} – ${short_date(bounds.to)}`;
			period.addOption(this.state.period, text);
		}
		period.addOption(CUSTOM, t('journal.view.period_custom'));
		period.setValue(this.state.period).onChange((value) => {
			if (value === CUSTOM) {
				period.setValue(this.state.period);
				this.ask_custom(bounds);
				return;
			}
			this.set_period(value as Period);
		});
	}

	/** Ask for a day or a range; the previous custom period is the start value. */
	private ask_custom(bounds: { from: string; to: string } | null): void {
		const today = format_date(new Date());
		const options = {
			title: t('journal.view.custom_title'),
			button: t('journal.view.apply'),
			range: true,
			from: bounds?.from ?? today,
			to: bounds && bounds.to !== bounds.from ? bounds.to : null,
		};
		new DateModal(this.ctx.app, options, (from, to) => {
			this.set_period(custom_period(from, to));
			this.redraw_filters();
		}).open();
	}

	private set_period(period: Period): void {
		this.state.period = period;
		this.save();
		this.search();
	}

	/** Draw the filter row again (new custom period in the dropdown). */
	private redraw_filters(): void {
		const filters = this.filters;
		if (!filters) return;
		filters.empty();
		this.render_filters(filters);
	}

	/** Switch similar entries on or off and search again. */
	private toggle_similar(): void {
		this.state.similar_always = !this.state.similar_always;
		this.similar_chip?.toggleClass('is-active', this.state.similar_always);
		this.save();
		this.search();
	}

	/** Hint "N similar hidden" with an arrow pointing up to the "Similar" chip; tap shows them. */
	private render_similar_hint(el: HTMLElement, count: number): void {
		const hint = el.createDiv({ cls: 'journal-prayer-similar-hint' });
		setIcon(hint.createSpan({ cls: 'journal-prayer-similar-hint-arrow' }), 'arrow-up');
		const text = hint.createSpan({ cls: 'journal-prayer-similar-hint-text', text: t('journal.view.similar_hidden', { count }) });
		setTooltip(text, t('journal.view.similar_hidden_tooltip'));
		text.addEventListener('click', () => this.toggle_similar());
		this.similar_hint = hint;
		this.place_hint();
	}

	/** Arrow below the middle of the chip, text centered on it but inside the row. */
	private place_hint(): void {
		const hint = this.similar_hint;
		const chip = this.similar_chip;
		const text = hint?.querySelector<HTMLElement>('.journal-prayer-similar-hint-text');
		if (!hint?.isConnected || !chip || !text) return;
		const row = hint.getBoundingClientRect();
		const box = chip.getBoundingClientRect();
		const x = box.left + box.width / 2 - row.left;
		const width = text.offsetWidth;
		const left = Math.max(0, Math.min(x - width / 2, row.width - width));
		hint.setCssProps({ '--journal-prayer-hint-arrow': `${x}px`, '--journal-prayer-hint-text': `${left}px` });
	}

	/** Run the search and draw the hits; without any filter only a hint. */
	private search(keep = 0): void {
		const el = this.results;
		if (!el) return;
		el.empty();
		this.similar_hint = null;
		const { query, period } = this.state;
		// Sections removed in the settings no longer filter.
		const sections = this.state.sections.filter((id) => this.ctx.sections.some((d) => d.id === id));
		if (query.trim() === '' && sections.length === 0 && period === 'all') {
			this.list.reset();
			el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.search_hint') });
			return;
		}
		const today = format_date(new Date());
		const day = custom_bounds(period);
		if (day && day.from === day.to && day.from <= today && !this.entries.some((e) => e.date === day.from)) {
			this.list.reset();
			this.render_missing_day(el, day.from);
			return;
		}
		const filter = { query, sections, ...period_range(period, today) };
		const { hits, spread } = search_entries(this.entries, filter);
		// The chip decides (without any hit they are shown anyway); with few hits the similar
		// entries are counted to point to the chip.
		const shown = this.state.similar_always || hits.length === 0;
		const similar = shown || hits.length < SIMILAR_BELOW
			? similar_entries(this.entries, filter, new Set(hits.map((h) => h.entry.date)), undefined, spread)
			: [];
		const count = hits.length === 1 ? t('journal.view.result_count_one') : t('journal.view.result_count', { count: hits.length });
		if (similar.length > 0 && !shown) this.render_similar_hint(el, similar.length);
		const line = el.createDiv({ cls: 'journal-prayer-result-count', text: count });
		if (similar.length > 0 && shown) line.appendText(` · ${t('journal.view.similar_count', { count: similar.length })}`);
		const visible = shown ? similar : [];
		const items = [...hits.map((hit) => ({ hit, similar: false })), ...visible.map((hit) => ({ hit, similar: true }))].sort(
			(a, b) => (a.hit.entry.date < b.hit.entry.date ? 1 : a.hit.entry.date > b.hit.entry.date ? -1 : 0),
		);
		this.list.render(el.createDiv(), items, keep);
	}

	/** Chosen day without entry: hint and button to create it. */
	private render_missing_day(el: HTMLElement, date: string): void {
		const box = el.createDiv({ cls: 'journal-prayer-empty journal-prayer-missing-day' });
		box.createDiv({ text: t('journal.view.no_entry_on_day') });
		const button = box.createEl('button', { cls: 'mod-cta', text: t('journal.view.create_entry') });
		button.addEventListener('click', () => void open_entry(this.ctx, date));
	}
}
