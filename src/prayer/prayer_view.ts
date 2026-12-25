import { type App, debounce, getIcon, ItemView, Platform, SearchComponent, setIcon, setTooltip, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { days_between, format_date } from '../shared/dates';
import { audio_link, type MarkedTranscriptApi, marked_transcript_api } from '../shared/marked_transcript';
import { ask_icon, first_icon } from '../views/icons';
import { LongPressLabels } from '../views/long_press_labels';
import { dom_menu, type IconColor, item_color } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import { AllTab } from './all_tab';
import { AnsweredTab } from './answered_tab';
import { ask_count, AskTab } from './ask_tab';
import {
	type DueContext,
	is_open_today,
	load_grouped,
	RECORD_BUTTON_CLASS,
	render_detail,
	add_tiles,
	render_tiles,
	save_grouped,
	show_recording,
} from './due_tab';
import { AudioPlayer } from '../views/audio_button';
import { append_voice_note } from './impressions';
import { show_impression_menu } from './impression_menu';
import { group_by_list, type ListGroup } from './overview';
import { round_age } from './rounds';
import type { PrayerLogStore } from './prayer_log_store';
import type { RequestActions } from './request_actions';
import { ask_add_request } from './prayer_note_pick';
import { ask_new_prayer_note } from './prayer_notes';
import { ListMenu } from './list_menu';
import { SubjectMenu } from './subject_menu';
import { FIRE_BURST_MS } from './subject_parts';
import { load_subjects, type Subject } from './subjects';

/** View type of the prayer overview. */
export const PRAYER_VIEW_TYPE = 'journal-prayer-overview';

/** First available icon of the candidates (names differ between Obsidian versions). */
export function prayer_icon(): string {
	return ['heart-handshake', 'hand-heart', 'heart'].find((name) => getIcon(name) !== null) ?? 'heart';
}

/** Tabs; `due` is shown as "Pray" (id kept for the stored view state). */
type Tab = 'due' | 'all' | 'ask' | 'answered';

const TABS: readonly Tab[] = ['due', 'all', 'ask', 'answered'];

/** Subjects for the area "Prayed": not open, not paused; longest ago first, then by title. */
function prayed_subjects(subjects: readonly Subject[]): Subject[] {
	return subjects
		.filter((s) => !s.due && !s.paused)
		.sort((a, b) => (a.latest ?? '').localeCompare(b.latest ?? '') || a.title.localeCompare(b.title));
}

/**
 * Prayer overview: due subjects as name tiles (tap = detail with requests), all subjects as
 * collapsible cards, ask, answered. Hold = card menu everywhere.
 */
export class PrayerView extends ItemView {
	private tab: Tab = 'due';
	private today = format_date(new Date());
	private subjects: Subject[] = [];
	private readonly answered: AnsweredTab;
	private readonly ask: AskTab;
	private readonly menus: SubjectMenu;
	private readonly lists: ListMenu;
	private readonly all: AllTab;
	/** Search text per tab; kept while the view is open. */
	private readonly queries: Partial<Record<Tab, string>> = {};
	private search_input: HTMLInputElement | null = null;
	/** Path of the subject shown in detail in tab "due", or null for the tiles. */
	private detail: string | null = null;
	/** Tab that "Back" in the detail returns to (the detail can be opened from "all"). */
	private back_tab: Tab = 'due';
	/** Scroll position (px) of the tab the detail was opened from, restored by "Back". */
	private back_scroll_px = 0;
	/** Unsaved impressions by note path; kept while the view is open. */
	private readonly drafts = new Map<string, string>();
	/** Plays voice notes linked in impressions. */
	private readonly player = new AudioPlayer();
	/** Subscription to start/end of recordings of marked-transcript (renewed if marked-transcript was reloaded). */
	private recording_watch: { api: MarkedTranscriptApi; off: () => void } | null = null;
	/** Notes whose switch "To pass on" is on; kept while the view is open. */
	private readonly share_drafts = new Set<string>();
	private impression_input: HTMLTextAreaElement | null = null;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly settings: () => PluginSettings,
		private readonly save_settings: () => Promise<void>,
		private readonly log: PrayerLogStore,
		private readonly actions: RequestActions,
	) {
		super(leaf);
		this.answered = new AnsweredTab(this.app, actions);
		this.ask = new AskTab(this.app, actions);
		this.lists = new ListMenu(this.app, settings, save_settings);
		this.menus = new SubjectMenu(this.app, settings, actions, (subject) => void this.toggle(subject));
		this.all = new AllTab(this.app, settings, {
			heading: (el, list) => this.render_heading(el, list),
			menu: (subject, at) => void this.menus.show(subject, at, () => this.open_detail(subject)),
			request_menu: (subject, request, at) => void this.actions.show_request_menu(subject.file, request, at, () => {}),
		});
	}

	getViewType(): string {
		return PRAYER_VIEW_TYPE;
	}

	getDisplayText(): string {
		return t('prayer.view.title');
	}

	getIcon(): string {
		return prayer_icon();
	}

	/** Reload shortly after changes to prayer notes or logs. */
	/** Subject whose fire bursts after "Prayed", and when it was pressed (ms). */
	private fire_burst: { path: string; at: number } | null = null;
	private readonly schedule_reload = debounce(() => void this.reload(), 500, true);

	async onOpen(): Promise<void> {
		const relevant = (path: string): boolean =>
			path.startsWith(`${this.settings().prayerFolder}/`) || this.log.is_log(path);
		this.registerEvent(this.app.metadataCache.on('changed', (file) => relevant(file.path) && this.schedule_reload()));
		this.registerEvent(this.app.vault.on('delete', (file) => relevant(file.path) && this.schedule_reload()));
		this.registerEvent(
			this.app.vault.on('rename', (file, old) => (relevant(file.path) || relevant(old)) && this.schedule_reload()),
		);
		// A new day changes what is due.
		this.registerInterval(
			window.setInterval(() => {
				if (format_date(new Date()) !== this.today) void this.reload();
			}, 60_000),
		);
		await this.reload();
	}

	async onClose(): Promise<void> {
		this.schedule_reload.cancel();
		this.stop_watching_recording();
		this.player.stop();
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

	/** Redraw after a settings change (e.g. paused lists). */
	async refresh(): Promise<void> {
		await this.reload();
	}

	/** Read prayer notes and logs again and redraw. */
	private async reload(): Promise<void> {
		this.today = format_date(new Date());
		try {
			this.subjects = await load_subjects(this.app, this.settings(), this.log, this.today);
		} catch (error) {
			console.error('journal-prayer: loading the prayer overview failed', error);
		}
		this.render();
	}

	/** Draw tabs, the search field (all tabs but "due") and the tab's content. */
	private render(): void {
		const el = this.contentEl;
		const refocus = this.search_input !== null && el.ownerDocument.activeElement === this.search_input;
		this.search_input = null;
		// Keep typing in the impression field when a reload redraws the view.
		const impression = this.impression_input;
		const refocus_impression = impression !== null && el.ownerDocument.activeElement === impression;
		const caret = impression?.selectionStart ?? 0;
		this.impression_input = null;
		el.empty();
		el.addClass('journal-prayer-overview');
		const tab = this.tab;
		if (tab === 'due') {
			const input = this.render_due(el);
			this.impression_input = input;
			if (refocus_impression && input) {
				input.focus();
				input.setSelectionRange(caret, caret);
			}
			return;
		}
		this.render_tab_bar(el);
		if (tab === 'all' && this.subjects.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.no_notes') });
			return;
		}
		const draw = (body: HTMLElement, query: string): void => {
			if (tab === 'ask') this.ask.render(body, this.subjects, query);
			else if (tab === 'answered') this.answered.render(body, this.subjects, query);
			else this.all.render(body, this.subjects, query);
		};
		this.render_search(el, tab, refocus, draw);
	}

	/** Search field above the content; typing redraws only the content, so the field keeps its focus. */
	private render_search(el: HTMLElement, tab: Tab, refocus: boolean, draw: (body: HTMLElement, query: string) => void): void {
		const search = new SearchComponent(el.createDiv({ cls: 'journal-prayer-search' }))
			.setPlaceholder(t(tab === 'all' ? 'prayer.view.search_placeholder' : 'prayer.view.search_requests'))
			.setValue(this.queries[tab] ?? '');
		const body = el.createDiv();
		search.onChange((value) => {
			this.queries[tab] = value;
			body.empty();
			draw(body, value);
		});
		draw(body, this.queries[tab] ?? '');
		this.search_input = search.inputEl;
		if (refocus) search.inputEl.focus();
	}

	/**
	 * The API of marked-transcript, subscribed to start/end of recordings to update the record buttons;
	 * null if not available.
	 */
	private watch_recording(): MarkedTranscriptApi | null {
		const api = marked_transcript_api(this.app);
		if (this.recording_watch?.api === api) return api;
		this.stop_watching_recording();
		if (api?.on_recording_change) {
			const off = api.on_recording_change((on) => {
				this.contentEl.querySelectorAll<HTMLElement>(`.${RECORD_BUTTON_CLASS}`).forEach((el) => show_recording(el, on));
			});
			this.recording_watch = { api, off };
		}
		return api;
	}

	/** End the subscription to marked-transcript. */
	private stop_watching_recording(): void {
		this.recording_watch?.off();
		this.recording_watch = null;
	}

	/** Record a voice note (marked-transcript API); its text and audio link go into the impression field. */
	private async record_impression(subject: Subject): Promise<void> {
		const api = marked_transcript_api(this.app);
		if (!api) return;
		const path = subject.file.path;
		try {
			await api.record({
				on_text: (text, audio) => {
					const link = audio ? audio_link(this.app, audio, path) : null;
					this.append_draft(path, text, link);
				},
				note_path: path,
			});
		} catch (error) {
			console.error('journal-prayer: voice note failed', error);
		}
	}

	/** Add a voice note to the unsaved impression of a note, in the field too if it is shown. */
	private append_draft(path: string, text: string, link: string | null): void {
		const draft = append_voice_note(this.drafts.get(path) ?? '', text, link);
		if (draft !== '') this.drafts.set(path, draft);
		const field = Array.from(this.contentEl.querySelectorAll<HTMLTextAreaElement>('textarea.journal-prayer-impression-input'))
			.find((el) => el.dataset.subject === path);
		if (!field) return;
		field.value = draft;
		// Lets the field update its "Save" button.
		field.dispatchEvent(new Event('input'));
	}

	/**
	 * Tab "Pray" (`due`): tab bar, then the tiles of the areas "Open" and "Prayed", or only the
	 * detail of one subject (returns its impression field). "Random next" always picks from "Open".
	 */
	private render_due(el: HTMLElement): HTMLTextAreaElement | null {
		const open = this.subjects.filter(is_open_today);
		const ctx: DueContext = {
			app: this.app,
			heading: (parent, list) => this.render_heading(parent, list),
			show: (subject) => {
				if (subject) {
					// "Back" returns to the tab of the tiles (kept when going on with "Random next").
					if (this.detail === null) this.remember_back();
					this.detail = subject.file.path;
					this.render();
					this.contentEl.scrollTop = 0;
				} else {
					this.close_detail();
					this.render();
					this.contentEl.scrollTop = this.back_scroll_px;
				}
			},
			toggle: (subject) => void this.toggle(subject),
			menu: (subject, at, requests) => void this.menus.show(subject, at, undefined, requests),
			request_menu: (subject, request, at) => this.actions.show_request_menu(subject.file, request, at, () => {}),
			impression_menu: (subject, impression, at) => show_impression_menu(this.app, this.actions, subject.file, impression, at),
			player: this.player,
			draft: (subject) => this.drafts.get(subject.file.path) ?? '',
			set_draft: (subject, text) => {
				if (text === '') this.drafts.delete(subject.file.path);
				else this.drafts.set(subject.file.path, text);
			},
			share_draft: (subject) => this.share_drafts.has(subject.file.path),
			set_share_draft: (subject, on) => {
				if (on) this.share_drafts.add(subject.file.path);
				else this.share_drafts.delete(subject.file.path);
			},
			record: this.watch_recording() ? (subject) => void this.record_impression(subject) : null,
			recording: () => marked_transcript_api(this.app)?.is_recording() ?? false,
			save_impression: (subject, text, share) => this.actions.add_impression(subject.file, text, share),
			fire_burst: (subject) => {
				const burst = this.fire_burst;
				if (!burst || burst.path !== subject.file.path) return null;
				const elapsed = Date.now() - burst.at;
				return elapsed < FIRE_BURST_MS ? elapsed : null;
			},
		};
		// The detail stays while its note exists, even if it is no longer due (e.g. paused).
		const detail = this.subjects.find((s) => s.file.path === this.detail);
		el.toggleClass('is-due-detail', detail !== undefined);
		if (detail) {
			return render_detail(el, detail, open, ctx);
		}
		if (this.detail !== null) {
			// The note is gone: back to the tab the detail was opened from.
			this.close_detail();
			if (this.tab !== 'due') {
				this.render();
				return null;
			}
		}
		this.render_tab_bar(el);
		if (this.subjects.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.no_notes') });
			return null;
		}
		const prayed = prayed_subjects(this.subjects);
		if (load_grouped(this.app)) this.render_by_list(el, open, prayed, ctx);
		else this.render_by_area(el, open, prayed, ctx);
		return null;
	}

	/** Layout "Without headings": area "Open" in one grid, below it area "Prayed" in one grid. */
	private render_by_area(el: HTMLElement, open: readonly Subject[], prayed: readonly Subject[], ctx: DueContext): void {
		this.render_area(el, 'is-open', first_icon('circle-dashed', 'circle'), t('prayer.view.due'), open.length);
		if (open.length === 0) el.createDiv({ cls: 'journal-prayer-empty', text: this.none_open_text() });
		else render_tiles(el, open, false, ctx);
		this.render_area(el, 'is-prayed', 'sun', t('prayer.view.prayed'), 0);
		if (prayed.length === 0) el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.none_prayed') });
		else render_tiles(el, prayed, true, ctx);
	}

	/**
	 * Layout "By list": one grid per list on an accent background. Its first cell (no frame) holds
	 * the heading and the round's age; the open tiles follow right next to it, then in a new row the
	 * prayed ones (longest ago first).
	 */
	private render_by_list(el: HTMLElement, open: readonly Subject[], prayed: readonly Subject[], ctx: DueContext): void {
		if (open.length === 0) el.createDiv({ cls: 'journal-prayer-empty', text: this.none_open_text() });
		const groups = group_by_list([...open, ...prayed], (s) => s.list, this.settings().prayerLists);
		this.round_groups = groups;
		for (const group of groups) {
			const grid = el.createDiv({ cls: 'journal-prayer-tiles journal-prayer-group' });
			const head = grid.createDiv({ cls: 'journal-prayer-group-head' });
			// Long names are cut in the cell: full name as tooltip.
			setTooltip(this.render_heading(head, group.list), group.list || t('prayer.view.no_list'));
			this.render_round_age(head, group.list);
			const open_part = group.items.filter((s) => open.includes(s));
			const prayed_part = group.items.filter((s) => !open.includes(s));
			add_tiles(grid, open_part, false, ctx);
			if (open_part.length > 0 && prayed_part.length > 0) grid.createDiv({ cls: 'journal-prayer-group-break' });
			add_tiles(grid, prayed_part, true, ctx);
		}
	}

	/** Heading of an area in tab "Pray": colored icon, label and count (if > 0). */
	private render_area(el: HTMLElement, cls: string, icon: string, label: string, count: number): void {
		const heading = el.createDiv({ cls: `journal-prayer-area-heading ${cls}` });
		setIcon(heading.createSpan({ cls: 'journal-prayer-area-icon' }), icon);
		heading.createSpan({ text: label });
		if (count > 0) heading.createSpan({ cls: 'journal-prayer-tab-count', text: String(count) });
	}

	/** Text of an empty area "Open". */
	private none_open_text(): string {
		return this.subjects.some((s) => s.round?.complete) ? t('prayer.view.round_complete') : t('prayer.view.none_due');
	}

	/** List groups drawn last, to find the round of a list heading. */
	private round_groups: readonly ListGroup<Subject>[] = [];

	/**
	 * Small line under a list heading ("By list"): since when its round runs, or that a new one
	 * starts tomorrow (setting `showRoundAge`).
	 */
	private render_round_age(el: HTMLElement, list: string): void {
		if (!this.settings().showRoundAge) return;
		const round = this.round_groups.find((g) => g.list === list)?.items.find((s) => s.round)?.round;
		if (!round?.start) return;
		const age = round_age(days_between(round.start, this.today));
		const text = round.complete ? t('prayer.view.round_next') : t(`prayer.view.round_age_${age.unit}`, { count: age.count });
		el.createDiv({ cls: 'journal-prayer-round-age', text });
	}

	/**
	 * Compact tab bar: colored icon, count and label; on mobile the labels hide when the bar is
	 * narrow (CSS container query), holding a tab then shows its label. Last button: "more" menu.
	 */
	private render_tab_bar(el: HTMLElement): void {
		const bar = el.createDiv({ cls: 'journal-prayer-tabs' });
		const tabs: [Tab, string, string, number][] = [
			['due', prayer_icon(), t('prayer.view.pray'), this.subjects.filter(is_open_today).length],
			['all', 'list', t('prayer.view.all'), 0],
			['ask', ask_icon(), t('prayer.view.ask'), ask_count(this.subjects)],
			['answered', 'check-circle-2', t('prayer.view.answered'), 0],
		];
		const labels = Platform.isMobile ? new LongPressLabels(bar, '.journal-prayer-tab[aria-label]') : null;
		for (const [tab, icon, label, count] of tabs) {
			const button = bar.createEl('button', { cls: `journal-prayer-tab is-${tab}` });
			// Label for holding on mobile; on desktop the text is always visible.
			if (labels) button.setAttr('aria-label', label);
			button.toggleClass('is-active', tab === this.tab);
			setIcon(button.createSpan({ cls: 'journal-prayer-tab-icon' }), icon);
			if (count > 0) button.createSpan({ cls: 'journal-prayer-tab-count', text: String(count) });
			button.createSpan({ cls: 'journal-prayer-tab-label', text: label });
			button.addEventListener('click', () => {
				if (labels?.consume_click()) return;
				this.tab = tab;
				this.detail = null;
				this.back_tab = 'due';
				this.render();
			});
		}
		const more = bar.createEl('button', { cls: 'journal-prayer-tab journal-prayer-tab-more' });
		setIcon(more.createSpan({ cls: 'journal-prayer-tab-icon' }), 'more-horizontal');
		more.addEventListener('click', () => {
			const rect = more.getBoundingClientRect();
			this.open_more_menu({ x: rect.left, y: rect.bottom });
		});
	}

	/**
	 * "More" menu of the tab bar: new prayer note, add request, add list, and per tab expand/collapse all
	 * cards ("all", not while searching) or the tile layout ("due").
	 */
	private open_more_menu(at: PressPoint): void {
		const menu = dom_menu();
		const add = (title: string, icon: string, color: IconColor, run: () => void): void => {
			menu.addItem((item) => {
				item.setTitle(title).setIcon(icon).onClick(run);
				item_color(item, color);
			});
		};
		add(t('command.new_prayer_note'), 'user-plus', 'blue', () => ask_new_prayer_note(this.app, this.settings(), { open: false }));
		add(t('prayer.view.add_request'), 'plus', 'green', () => ask_add_request(this.app, this.settings(), this.actions, null));
		add(t('prayer.list.add'), 'list-plus', 'cyan', () => this.lists.ask_add());
		if (this.tab === 'all' && (this.queries.all ?? '').trim() === '' && this.subjects.length > 0) {
			menu.addSeparator();
			const expanded = this.all.all_expanded();
			add(
				t(expanded ? 'prayer.view.collapse_all' : 'prayer.view.expand_all'),
				expanded ? 'chevrons-down-up' : 'chevrons-up-down',
				'purple',
				() => this.all.set_all_expanded(!expanded),
			);
		}
		if (this.tab === 'due') {
			menu.addSeparator();
			const grouped = load_grouped(this.app);
			const label = t(grouped ? 'prayer.view.tiles_one_grid' : 'prayer.view.tiles_by_list');
			add(label, grouped ? 'layout-grid' : 'list', 'orange', () => {
				save_grouped(this.app, !grouped);
				this.render();
			});
		}
		menu.showAtPosition(at);
	}

	/** List heading (returned); holding it opens the list menu (rename, order, pause, delete). */
	private render_heading(el: HTMLElement, list: string): HTMLElement {
		const heading = el.createEl('h4', { cls: 'journal-prayer-list-heading', text: list || t('prayer.view.no_list') });
		if (list === '') return heading;
		const paused = this.settings().pausedLists.includes(list);
		// Lists only found in notes (not configured) are greyed out.
		heading.toggleClass('is-unlisted', !this.settings().prayerLists.includes(list));
		if (paused) {
			heading.addClass('is-paused');
			heading.createSpan({ cls: 'journal-prayer-list-paused', text: ` · ${t('prayer.view.paused')}` });
		}
		on_press(
			heading,
			() => {},
			(at) => this.lists.show(list, at),
		);
		return heading;
	}

	/** Show the prayer detail of a subject from another tab; "Back" returns there. */
	private open_detail(subject: Subject): void {
		this.remember_back();
		this.tab = 'due';
		this.detail = subject.file.path;
		this.render();
		this.contentEl.scrollTop = 0;
	}

	/** Remember the current tab and its scroll position for "Back" from the detail. */
	private remember_back(): void {
		this.back_tab = this.tab;
		this.back_scroll_px = this.contentEl.scrollTop;
	}

	/** Leave the detail: back to the tab it was opened from. */
	private close_detail(): void {
		this.detail = null;
		this.tab = this.back_tab;
		this.back_tab = 'due';
	}

	/** Log a prayer or take it back, then reload. */
	private async toggle(subject: Subject): Promise<void> {
		// The fire bursts only after "Prayed"; a redraw meanwhile resumes it (see `fire_burst`).
		this.fire_burst = subject.prayed_today ? null : { path: subject.file.path, at: Date.now() };
		await this.log.toggle(subject.file, this.today, subject.prayed_today);
		await this.reload();
	}
}

/** Open the prayer overview in a tab, reusing an open one. */
export async function open_prayer_view(app: App): Promise<void> {
	const leaf = app.workspace.getLeavesOfType(PRAYER_VIEW_TYPE)[0] ?? app.workspace.getLeaf('tab');
	if (!(leaf.view instanceof PrayerView)) await leaf.setViewState({ type: PRAYER_VIEW_TYPE, active: true });
	await app.workspace.revealLeaf(leaf);
}
