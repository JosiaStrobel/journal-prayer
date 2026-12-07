/** Tab "Search" of the journal overview: full text, section and period filters, hits by month. */

import { debounce, DropdownComponent, getLanguage, SearchComponent, setIcon } from 'obsidian';
import { t } from '../i18n';
import { format_date } from '../shared/dates';
import { PagedList } from '../views/paged_list';
import { type CardContext, render_entry_card, section_icon } from './entry_card';
import type { JournalEntry } from './entry';
import { entry_years, type Period, period_range, search_entries, type SearchHit } from './journal_search';

/** Filters of the search; `sections` and `period` are kept per device. */
export interface SearchState {
	query: string;
	sections: string[];
	period: Period;
}

/** Delay between typing and searching. */
const SEARCH_DELAY_MS = 250;

/** Search field, filters and results; typing redraws only the results, so the field keeps its focus. */
export class SearchTab {
	private readonly list: PagedList<SearchHit>;
	private entries: readonly JournalEntry[] = [];
	private results: HTMLElement | null = null;
	private input: HTMLInputElement | null = null;

	constructor(
		private readonly ctx: CardContext,
		private readonly state: SearchState,
		private readonly save: () => void,
	) {
		this.list = new PagedList((el, hit, prev) => {
			const month = hit.entry.date.slice(0, 7);
			if (prev?.entry.date.slice(0, 7) !== month) {
				el.createEl('h4', { cls: 'journal-prayer-list-heading', text: month_label(month) });
			}
			render_entry_card(el, hit.entry, this.ctx, hit.snippet);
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
		this.render_filters(el.createDiv({ cls: 'journal-prayer-filters' }));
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

	/** Cancel a pending search (view closes). */
	cancel(): void {
		this.schedule_search.cancel();
	}

	private readonly schedule_search = debounce(() => this.search(), SEARCH_DELAY_MS, true);

	/** Section chips (multiple choice) and the period dropdown. */
	private render_filters(el: HTMLElement): void {
		for (const def of this.ctx.sections) {
			const chip = el.createEl('button', { cls: `journal-prayer-chip is-${def.id}` });
			setIcon(chip.createSpan({ cls: 'journal-prayer-chip-icon' }), section_icon(def.id));
			chip.createSpan({ text: def.heading });
			chip.toggleClass('is-active', this.state.sections.includes(def.id));
			chip.addEventListener('click', () => {
				const on = !this.state.sections.includes(def.id);
				this.state.sections = on ? [...this.state.sections, def.id] : this.state.sections.filter((id) => id !== def.id);
				chip.toggleClass('is-active', on);
				this.save();
				this.search();
			});
		}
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
		const range = period_range(period, format_date(new Date()));
		const hits = search_entries(this.entries, { query, sections, ...range });
		el.createDiv({ cls: 'journal-prayer-result-count', text: hits.length === 1 ? t('journal.view.result_count_one') : t('journal.view.result_count', { count: hits.length }) });
		this.list.render(el.createDiv(), hits, keep);
	}
}

/** Month heading, e.g. "December 2026". */
function month_label(month: string): string {
	const [y, m] = month.split('-').map(Number) as [number, number];
	return new Date(y, m - 1, 1).toLocaleDateString(getLanguage(), { month: 'long', year: 'numeric' });
}
