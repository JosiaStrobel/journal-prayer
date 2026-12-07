/** Journal overview: timeline of all entries and full-text search; editing stays in the editor. */

import { type App, ItemView, Platform, setIcon, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { first_icon, journal_icon } from '../views/icons';
import { LongPressLabels } from '../views/long_press_labels';
import { PagedList } from '../views/paged_list';
import type { JournalEntry } from './entry';
import { type CardContext, render_entry_card } from './entry_card';
import type { Journal } from './journal';
import type { JournalIndex } from './journal_index';
import { is_period } from './journal_search';
import { SearchTab, type SearchState } from './search_tab';

/** View type of the journal overview. */
export const JOURNAL_VIEW_TYPE = 'journal-prayer-journal-overview';

type Tab = 'timeline' | 'search';

const TABS: readonly Tab[] = ['timeline', 'search'];

/** Device state (local storage): last tab and search filters. */
const KEY = 'journal-prayer-journal-overview';
const SCHEMA_VERSION = 1;

/** Distance from the end of the content at which the next page is drawn, in px. */
const MORE_MARGIN_PX = 800;

/** Journal overview with the tabs "Timeline" and "Search". */
export class JournalView extends ItemView {
	private tab: Tab = 'timeline';
	private entries: JournalEntry[] | null = null;
	private readonly ctx: CardContext;
	private readonly timeline: PagedList<JournalEntry>;
	private readonly search: SearchTab;
	private readonly search_state: SearchState = { query: '', sections: [], period: 'all', similar_always: false };
	private stop_listening: (() => void) | null = null;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly journal: Journal,
		private readonly index: JournalIndex,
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
		this.stop_listening = this.index.on_change(() => void this.reload());
		this.registerDomEvent(this.contentEl, 'scroll', () => this.on_scroll());
		this.render();
		await this.reload();
	}

	async onClose(): Promise<void> {
		this.stop_listening?.();
		this.stop_listening = null;
		this.search.cancel();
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
		const keep = keep_place ? (this.tab === 'timeline' ? this.timeline.count : this.search.count) : 0;
		el.empty();
		el.addClass('journal-prayer-overview');
		this.render_tab_bar(el);
		if (this.entries === null) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.loading') });
			return;
		}
		if (this.tab === 'search') this.search.render(el, this.entries, keep);
		else if (this.entries.length === 0) el.createDiv({ cls: 'journal-prayer-empty', text: t('journal.view.no_entries') });
		else this.timeline.render(el.createDiv(), this.entries, keep);
		if (keep_place) el.scrollTop = scroll;
	}

	/** Compact tab bar like in the prayer overview; on narrow mobile bars only icons (hold = label). */
	private render_tab_bar(el: HTMLElement): void {
		const bar = el.createDiv({ cls: 'journal-prayer-tabs' });
		const tabs: [Tab, string, string][] = [
			['timeline', first_icon('history', 'clock'), t('journal.view.timeline')],
			['search', 'search', t('journal.view.search')],
		];
		const labels = Platform.isMobile ? new LongPressLabels(bar, '.journal-prayer-tab[aria-label]') : null;
		for (const [tab, icon, label] of tabs) {
			const button = bar.createEl('button', { cls: `journal-prayer-tab is-${tab}` });
			if (labels) button.setAttr('aria-label', label);
			button.toggleClass('is-active', tab === this.tab);
			setIcon(button.createSpan({ cls: 'journal-prayer-tab-icon' }), icon);
			button.createSpan({ cls: 'journal-prayer-tab-label', text: label });
			button.addEventListener('click', () => {
				if (labels?.consume_click()) return;
				if (tab === this.tab) return;
				this.tab = tab;
				this.save_state();
				this.render();
				this.contentEl.scrollTop = 0;
			});
		}
	}

	/** Draw the next page when the end of the content comes near. */
	private on_scroll(): void {
		const el = this.contentEl;
		if (el.scrollTop + el.clientHeight < el.scrollHeight - MORE_MARGIN_PX) return;
		if (this.tab === 'timeline') this.timeline.more();
		else this.search.more();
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
	}

	private save_state(): void {
		const { sections, period, similar_always } = this.search_state;
		this.app.saveLocalStorage(KEY, { schemaVersion: SCHEMA_VERSION, tab: this.tab, sections, period, similar_always });
	}
}

/** Open the journal overview in a tab, reusing an open one. */
export async function open_journal_view(app: App): Promise<void> {
	const leaf = app.workspace.getLeavesOfType(JOURNAL_VIEW_TYPE)[0] ?? app.workspace.getLeaf('tab');
	if (!(leaf.view instanceof JournalView)) await leaf.setViewState({ type: JOURNAL_VIEW_TYPE, active: true });
	await app.workspace.revealLeaf(leaf);
}
