/** Journal overview: timeline of all entries, calendar and full-text search; editing stays in the editor. */

import { type App, ItemView, Platform, setIcon, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { type MessageKey, t } from '../i18n';
import type { PluginSettings } from '../settings';
import { AnchorPopup } from '../views/anchor_popup';
import { first_icon, journal_icon } from '../views/icons';
import { LongPressLabels } from '../views/long_press_labels';
import { PagedList } from '../views/paged_list';
import { CalendarTab, type CalendarState } from './calendar_tab';
import type { JournalEntry } from './entry';
import { type CardContext, render_entry_card } from './entry_card';
import type { Journal } from './journal';
import type { EventIndex } from './event_index';
import type { JournalIndex } from './journal_index';
import { is_period } from './journal_search';
import { show_new_entry_menu } from './new_entry';
import { SearchTab, type SearchState } from './search_tab';

/** View type of the journal overview. */
export const JOURNAL_VIEW_TYPE = 'journal-prayer-journal-overview';

type Tab = 'timeline' | 'calendar' | 'search';

const TABS: readonly Tab[] = ['timeline', 'calendar', 'search'];

/** Icon and label key of each tab. */
const TAB_ICONS: Record<Tab, [() => string, MessageKey]> = {
	timeline: [() => first_icon('history', 'clock'), 'journal.view.timeline'],
	calendar: [() => first_icon('calendar-days', 'calendar'), 'journal.view.calendar'],
	search: [() => 'search', 'journal.view.search'],
};

/** Device state (local storage): last tab, search filters and calendar mode. */
const KEY = 'journal-prayer-journal-overview';
const SCHEMA_VERSION = 1;

/** Distance from the end of the content at which the next page is drawn, in px. */
const MORE_MARGIN_PX = 800;

/** Journal overview with the tabs "Timeline", "Calendar" and "Search". */
export class JournalView extends ItemView {
	private tab: Tab = 'timeline';
	private entries: JournalEntry[] | null = null;
	private readonly ctx: CardContext;
	private readonly timeline: PagedList<JournalEntry>;
	private readonly search: SearchTab;
	private readonly search_state: SearchState = { query: '', sections: [], period: 'all', similar_always: false };
	private readonly calendar: CalendarTab;
	private readonly calendar_state: CalendarState = { mode: 'year', on_this_day_open: true };
	private readonly popup: AnchorPopup;
	private stop_listening: (() => void) | null = null;
	/** Sticky head of the view (tab bar, calendar filter or month bar). */
	private head: HTMLElement | null = null;
	/** Keeps `--journal-prayer-head-height` up to date, for the pinned year headings below the head. */
	private head_observer: ResizeObserver | null = null;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly journal: Journal,
		private readonly index: JournalIndex,
		private readonly events: EventIndex,
		private readonly settings: () => PluginSettings,
	) {
		super(leaf);
		this.ctx = {
			app: this.app,
			journal,
			get sections() {
				return settings().sections;
			},
		};
		this.timeline = new PagedList((el, entry, prev) => {
			const year = entry.date.slice(0, 4);
			if (prev?.date.slice(0, 4) !== year) el.createEl('h4', { cls: 'journal-prayer-list-heading', text: year });
			render_entry_card(el, entry, this.ctx);
		});
		this.search = new SearchTab(this.ctx, this.search_state, () => this.save_state());
		this.popup = new AnchorPopup(this.contentEl, 'journal-prayer-popup');
		const show_on_this_day = (): boolean => settings().showOnThisDay;
		const save = (): void => this.save_state();
		this.calendar = new CalendarTab(this.ctx, this.calendar_state, save, this.contentEl, this.popup, {
			show_on_this_day,
			redraw: () => this.render(),
			head: () => this.head,
			add_tab_button: (bar, tab, labels) => this.tab_button(bar, tab, labels, true),
			add_new_button: (bar, labels) => this.new_button(bar, labels),
			events: () => this.events.all(),
		});
		this.load_state();
	}

	getViewType(): string {
		return JOURNAL_VIEW_TYPE;
	}

	getDisplayText(): string {
		return t('journal.view.title');
	}

	getIcon(): string {
		return journal_icon();
	}

	async onOpen(): Promise<void> {
		const stop_entries = this.index.on_change(() => void this.reload());
		const stop_events = this.events.on_change(() => void this.reload());
		this.stop_listening = () => {
			stop_entries();
			stop_events();
		};
		this.head_observer = new ResizeObserver(() => {
			this.contentEl.style.setProperty('--journal-prayer-head-height', `${this.head?.offsetHeight ?? 0}px`);
		});
		this.registerDomEvent(this.contentEl, 'scroll', () => this.fill());
		this.registerDomEvent(this.contentEl, 'pointerdown', (evt) => this.popup.pointer_down(evt), { capture: true });
		this.registerDomEvent(this.contentEl, 'click', (evt) => this.popup.click(evt), { capture: true });
		this.render();
		await this.reload();
	}

	async onClose(): Promise<void> {
		this.stop_listening?.();
		this.stop_listening = null;
		this.search.cancel();
		this.head_observer?.disconnect();
		this.head_observer = null;
	}

	onResize(): void {
		this.fill();
	}

	getState(): Record<string, unknown> {
		return { tab: this.tab };
	}

	async setState(state: unknown, result: ViewStateResult): Promise<void> {
		const tab = (state as { tab?: unknown } | null)?.tab;
		if (TABS.includes(tab as Tab)) this.tab = tab as Tab;
		this.render();
		await super.setState(state, result);
	}

	/** Switch to the calendar at the month of `date`. */
	show_calendar(date: string): void {
		this.tab = 'calendar';
		this.save_state();
		this.calendar.show_date(date);
		this.contentEl.scrollTop = 0;
		this.render();
	}

	/** Read entries again (only changed notes) and redraw at the same place. */
	async refresh(): Promise<void> {
		await this.reload();
	}

	private async reload(): Promise<void> {
		try {
			this.entries = await this.index.entries();
		} catch (error) {
			console.error('journal-prayer: loading the journal overview failed', error);
			this.entries = [];
		}
		this.render(true);
	}

	/** Draw tab bar and content; `keep_place` keeps the drawn items and the scroll position. */
	private render(keep_place = false): void {
		const el = this.contentEl;
		const scroll = el.scrollTop;
		const keep = keep_place ? this.current().count : 0;
		el.empty();
		this.popup.forget();
		el.addClass('journal-prayer-overview');
		el.addClass('journal-prayer-journal-overview');
		// Sticky head: the tab bar (with the calendar filter), or the month bar of the calendar's month
		// grid, which has its own buttons for the other tabs.
		this.head = el.createDiv({ cls: 'journal-prayer-overview-head' });
		this.head_observer?.disconnect();
		this.head_observer?.observe(this.head);
		if (this.tab !== 'calendar' || this.calendar_state.mode !== 'month') this.render_tab_bar(this.head);
		if (this.entries === null) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.loading') });
			return;
		}
		this.head.toggleClass('is-before-search', this.tab === 'search');
		if (this.tab === 'search') this.search.render(el, this.entries, keep);
		else if (this.tab === 'calendar') this.calendar.render(el, this.entries, keep);
		else if (this.entries.length === 0) el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.no_entries') });
		else this.timeline.render(el.createDiv(), this.entries, keep);
		if (keep_place) el.scrollTop = scroll;
		if (this.tab === 'calendar') this.calendar.place();
		this.fill();
	}

	/** Paged content of the current tab. */
	private current(): { count: number; more(): boolean } {
		if (this.tab === 'search') return this.search;
		return this.tab === 'calendar' ? this.calendar : this.timeline;
	}

	/** Compact tab bar like in the prayer overview; on narrow mobile bars only icons (hold = label). */
	private render_tab_bar(el: HTMLElement): void {
		const bar = el.createDiv({ cls: 'journal-prayer-tabs' });
		const labels = Platform.isMobile ? new LongPressLabels(bar, '.journal-prayer-tab[aria-label]') : null;
		for (const tab of TABS) this.tab_button(bar, tab, labels, false);
		this.new_button(bar, labels);
	}

	/** Button "+" at the right end of a bar: menu with today, yesterday, choose date. */
	private new_button(bar: HTMLElement, labels: LongPressLabels | null): void {
		const button = bar.createEl('button', {
			cls: 'journal-prayer-tab journal-prayer-tab-more journal-prayer-tab-new',
			attr: { 'aria-label': t('new_entry.button') },
		});
		setIcon(button.createSpan({ cls: 'journal-prayer-tab-icon' }), 'plus');
		button.addEventListener('click', () => {
			if (labels?.consume_click()) return;
			const rect = button.getBoundingClientRect();
			show_new_entry_menu(this.app, this.journal, { x: rect.left, y: rect.bottom });
		});
	}

	/** Button of a tab; `icon_only` (in the month bar of the calendar) with the label as tooltip. */
	private tab_button(bar: HTMLElement, tab: Tab, labels: LongPressLabels | null, icon_only: boolean): void {
		const [icon, label] = TAB_ICONS[tab];
		const button = bar.createEl('button', { cls: `journal-prayer-tab is-${tab}` });
		if (labels || icon_only) button.setAttr('aria-label', t(label));
		button.toggleClass('is-active', tab === this.tab);
		setIcon(button.createSpan({ cls: 'journal-prayer-tab-icon' }), icon());
		if (!icon_only) button.createSpan({ cls: 'journal-prayer-tab-label', text: t(label) });
		button.addEventListener('click', () => {
			if (labels?.consume_click()) return;
			if (tab === this.tab) return;
			this.tab = tab;
			this.save_state();
			this.contentEl.scrollTop = 0;
			this.render();
		});
	}

	/**
	 * Draw further pages while the end of the content is near (also when it does not fill the view);
	 * the calendar draws older years at the top.
	 */
	private fill(): void {
		const el = this.contentEl;
		if (this.tab === 'calendar') this.calendar.fill_above();
		while (el.clientHeight > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - MORE_MARGIN_PX) {
			if (!this.current().more()) return;
		}
	}

	/** Restore tab and search filters of this device. */
	private load_state(): void {
		const stored: unknown = this.app.loadLocalStorage(KEY);
		if (typeof stored !== 'object' || stored === null) return;
		const s = stored as Record<string, unknown>;
		if (TABS.includes(s.tab as Tab)) this.tab = s.tab as Tab;
		if (Array.isArray(s.sections)) this.search_state.sections = s.sections.filter((id): id is string => typeof id === 'string');
		if (is_period(s.period)) this.search_state.period = s.period;
		if (typeof s.similar_always === 'boolean') this.search_state.similar_always = s.similar_always;
		if (s.calendar_mode === 'year' || s.calendar_mode === 'month') this.calendar_state.mode = s.calendar_mode;
		if (typeof s.on_this_day_open === 'boolean') this.calendar_state.on_this_day_open = s.on_this_day_open;
	}

	private save_state(): void {
		const { sections, period, similar_always } = this.search_state;
		const { mode: calendar_mode, on_this_day_open } = this.calendar_state;
		this.app.saveLocalStorage(KEY, {
			schemaVersion: SCHEMA_VERSION,
			tab: this.tab,
			sections,
			period,
			similar_always,
			calendar_mode,
			on_this_day_open,
		});
	}
}

/** Open the journal overview in a tab, reusing an open one; with `calendar_date` at that month of the calendar. */
export async function open_journal_view(app: App, calendar_date?: string): Promise<void> {
	const leaf = app.workspace.getLeavesOfType(JOURNAL_VIEW_TYPE)[0] ?? app.workspace.getLeaf('tab');
	if (!(leaf.view instanceof JournalView)) await leaf.setViewState({ type: JOURNAL_VIEW_TYPE, active: true });
	await app.workspace.revealLeaf(leaf);
	if (calendar_date && leaf.view instanceof JournalView) leaf.view.show_calendar(calendar_date);
}
