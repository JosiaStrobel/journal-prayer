/** Tab "Search" of the journal overview: full text, section and period filters, hits by year, similar entries. */

import { debounce, DropdownComponent, Platform, SearchComponent, setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';
import { format_date } from '../shared/dates';
import { PagedList } from '../views/paged_list';
import { type CardContext, render_entry_card } from './entry_card';
import { section_icon } from '../views/icons';
import { LongPressLabels } from '../views/long_press_labels';
import { BarFit } from './section_buttons';
import type { JournalEntry } from './entry';
import { entry_years, type Period, period_range, search_entries, type SearchHit } from './journal_search';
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

/** Delay between typing and searching. */
const SEARCH_DELAY_MS = 250;

/** Search field, filters and results; typing redraws only the results, so the field keeps its focus. */
export class SearchTab {
	private readonly list: PagedList<ListItem>;
	private entries: readonly JournalEntry[] = [];
	private results: HTMLElement | null = null;
	private input: HTMLInputElement | null = null;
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
		const similar = add_chip('is-similar', 'sparkles', t('journal.view.similar_chip'), () => {
			this.state.similar_always = !this.state.similar_always;
			similar.toggleClass('is-active', this.state.similar_always);
			this.save();
			this.search();
		});
		setTooltip(similar, t('journal.view.similar_chip_tooltip'));
		similar.toggleClass('is-active', this.state.similar_always);
		const period = new DropdownComponent(el.createDiv({ cls: 'journal-prayer-period' }))
			.addOption('all', t('journal.view.period_all'))
			.addOption('30d', t('journal.view.period_30d'))
			.addOption('12m', t('journal.view.period_12m'));
		const years = entry_years(this.entries);
		for (const year of years) period.addOption(year, year);
		// A stored year without entries falls back to "all".
		if (/^\d{4}$/.test(this.state.period) && !years.includes(this.state.period)) this.state.period = 'all';
		period.setValue(this.state.period).onChange((value) => {
			this.state.period = value as Period;
			this.save();
			this.search();
		});
	}

	/** Run the search and draw the hits; without any filter only a hint. */
	private search(keep = 0): void {
		const el = this.results;
		if (!el) return;
		el.empty();
		const { query, period } = this.state;
		// Sections removed in the settings no longer filter.
		const sections = this.state.sections.filter((id) => this.ctx.sections.some((d) => d.id === id));
		if (query.trim() === '' && sections.length === 0 && period === 'all') {
			this.list.reset();
			el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.search_hint') });
			return;
		}
		const filter = { query, sections, ...period_range(period, format_date(new Date())) };
		const hits = search_entries(this.entries, filter);
		const similar = this.state.similar_always || hits.length < SIMILAR_BELOW ? similar_entries(this.entries, filter, new Set(hits.map((h) => h.entry.date))) : [];
		const count = hits.length === 1 ? t('journal.view.result_count_one') : t('journal.view.result_count', { count: hits.length });
		const text = similar.length > 0 ? `${count} · ${t('journal.view.similar_count', { count: similar.length })}` : count;
		el.createDiv({ cls: 'journal-prayer-result-count', text });
		const items = [...hits.map((hit) => ({ hit, similar: false })), ...similar.map((hit) => ({ hit, similar: true }))].sort(
			(a, b) => (a.hit.entry.date < b.hit.entry.date ? 1 : a.hit.entry.date > b.hit.entry.date ? -1 : 0),
		);
		this.list.render(el.createDiv(), items, keep);
	}
}
