import { type App, debounce, getIcon, getLanguage, ItemView, Menu, SearchComponent, setIcon, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { display_date, format_date } from '../shared/dates';
import { ask_icon } from '../views/icons';
import { on_press, type PressPoint } from '../views/press';
import { AnsweredTab } from './answered_tab';
import { ask_count, AskTab } from './ask_tab';
import { group_by_list, matches_query } from './overview';
import type { PrayerLogStore } from './prayer_log_store';
import { type RequestActions, short_text } from './request_actions';
import { ask_add_request } from './prayer_note_pick';
import { ask_edit_prayer_note, write_prayer_note_changes } from './edit_prayer_modal';
import { ask_new_prayer_note } from './prayer_notes';
import type { PrayerRequest } from './requests';
import { type LinkedPerson, load_subjects, type Subject } from './subjects';

/** View type of the prayer overview. */
export const PRAYER_VIEW_TYPE = 'journal-prayer-overview';

/** First available icon of the candidates (names differ between Obsidian versions). */
export function prayer_icon(): string {
	return ['heart-handshake', 'hand-heart', 'heart'].find((name) => getIcon(name) !== null) ?? 'heart';
}

type Tab = 'due' | 'all' | 'ask' | 'answered';

const TABS: readonly Tab[] = ['due', 'all', 'ask', 'answered'];

/** Prayer overview: due and all subjects by list (tap = prayed, hold = menu), ask, answered. */
export class PrayerView extends ItemView {
	private tab: Tab = 'due';
	private today = format_date(new Date());
	private subjects: Subject[] = [];
	private readonly answered: AnsweredTab;
	private readonly ask: AskTab;
	/** The open request menu; `silent` once replaced by another one. */
	private request_menu: { menu: Menu | null; silent: boolean } | null = null;
	/** Search text per tab; kept while the view is open. */
	private readonly queries: Partial<Record<Tab, string>> = {};
	private search_input: HTMLInputElement | null = null;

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
		el.empty();
		el.addClass('journal-prayer-overview');
		this.render_tabs(el);
		const tab = this.tab;
		if (tab === 'due') {
			const shown = this.subjects.filter((s) => s.due || s.prayed_today);
			if (shown.length === 0) {
				const empty = this.subjects.length === 0 ? t('prayer.view.no_notes') : t('prayer.view.none_due');
				el.createDiv({ cls: 'journal-prayer-empty', text: empty });
			} else this.render_groups(el, shown);
			return;
		}
		if (tab === 'all' && this.subjects.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.no_notes') });
			return;
		}
		const draw = (body: HTMLElement, query: string): void => {
			if (tab === 'ask') this.ask.render(body, this.subjects, query);
			else if (tab === 'answered') this.answered.render(body, this.subjects, query);
			else this.render_groups(body, this.subjects.filter((s) => matches_query(search_texts(s), query)));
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

	/** Subjects grouped by list. */
	private render_groups(el: HTMLElement, found: Subject[]): void {
		if (found.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.no_matches') });
			return;
		}
		for (const group of group_by_list(found, (s) => s.list, this.settings().prayerLists)) {
			this.render_heading(el, group.list);
			for (const subject of group.items) this.render_card(el, subject);
		}
	}

	/** Buttons for a new prayer note and a new request, then the tab buttons. */
	private render_tabs(el: HTMLElement): void {
		const actions = el.createDiv({ cls: 'journal-prayer-actions' });
		const buttons: [string, string, () => void][] = [
			['user-plus', t('command.new_prayer_note'), () => ask_new_prayer_note(this.app, this.settings())],
			['plus', t('prayer.view.add_request'), () => ask_add_request(this.app, this.settings(), this.actions, null)],
		];
		for (const [icon, label, run] of buttons) {
			const button = actions.createEl('button', { cls: 'journal-prayer-action' });
			setIcon(button.createSpan({ cls: 'journal-prayer-action-icon' }), icon);
			button.createSpan({ text: label });
			button.addEventListener('click', run);
		}
		const bar = el.createDiv({ cls: 'journal-prayer-tabs' });
		const open = this.subjects.filter((s) => s.due && !s.prayed_today).length;
		const tabs: [Tab, string][] = [
			['due', t('prayer.view.due', { count: open })],
			['all', t('prayer.view.all')],
			['ask', t('prayer.view.ask', { count: ask_count(this.subjects) })],
			['answered', t('prayer.view.answered')],
		];
		for (const [tab, label] of tabs) {
			const button = bar.createEl('button', { cls: 'journal-prayer-tab', text: label });
			button.toggleClass('is-active', tab === this.tab);
			button.addEventListener('click', () => {
				this.tab = tab;
				this.render();
			});
		}
	}

	/** List heading; in tab "all" holding it opens the menu to pause or resume the list. */
	private render_heading(el: HTMLElement, list: string): void {
		const heading = el.createEl('h4', { cls: 'journal-prayer-list-heading', text: list || t('prayer.view.no_list') });
		if (list === '') return;
		const paused = this.settings().pausedLists.includes(list);
		if (paused) {
			heading.addClass('is-paused');
			heading.createSpan({ cls: 'journal-prayer-list-paused', text: ` · ${t('prayer.view.paused')}` });
		}
		if (this.tab !== 'all') return;
		on_press(
			heading,
			() => {},
			(at) => {
				const menu = new Menu();
				menu.addItem((item) =>
					item
						.setTitle(t(paused ? 'prayer.view.resume_list' : 'prayer.view.pause_list'))
						.setIcon(paused ? 'play' : 'pause')
						.onClick(() => void this.set_list_paused(list, !paused)),
				);
				menu.showAtPosition(at);
			},
		);
	}

	/** Pause or resume a whole list (settings); the view redraws after saving. */
	private async set_list_paused(list: string, paused: boolean): Promise<void> {
		const settings = this.settings();
		const others = settings.pausedLists.filter((l) => l !== list);
		settings.pausedLists = paused ? [...others, list] : others;
		await this.save_settings();
	}

	/** One subject: title, state, linked person and requests to ask (tab "all"), open requests. */
	private render_card(el: HTMLElement, subject: Subject): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		card.toggleClass('is-done', subject.prayed_today);
		card.toggleClass('is-paused', subject.paused);
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check' }), subject.prayed_today ? 'check-circle-2' : 'circle');
		head.createSpan({ cls: 'journal-prayer-card-title', text: subject.title });
		head.createSpan({ cls: 'journal-prayer-card-state', text: this.state_text(subject) });
		if (this.tab === 'all' && subject.person) this.render_person(card, subject, subject.person);
		if (subject.open.length > 0) {
			const list = card.createEl('ul', { cls: 'journal-prayer-card-requests' });
			for (const request of subject.open) {
				const li = list.createEl('li', { text: request.text });
				if (request.deadline) {
					const date = display_date(request.deadline, getLanguage(), { day: 'numeric', month: 'short' });
					li.createSpan({ cls: 'journal-prayer-card-deadline', text: ` · ${t('prayer.view.until', { date })}` });
				}
			}
		}
		if (this.tab === 'all') {
			for (const request of subject.asks) {
				const row = card.createDiv({ cls: 'journal-prayer-card-ask' });
				setIcon(row.createSpan({ cls: 'journal-prayer-card-person-icon' }), ask_icon());
				row.createSpan({ text: t('prayer.view.ask_hint', { text: request.text }) });
			}
		}
		on_press(
			card,
			() => void this.toggle(subject),
			(at) => this.show_menu(subject, at),
		);
	}

	/** Linked person below the title; tap opens the person's note, hold shows the card menu. */
	private render_person(card: HTMLElement, subject: Subject, person: LinkedPerson): void {
		const row = card.createDiv({ cls: 'journal-prayer-card-person' });
		row.toggleClass('is-unresolved', person.target === null);
		setIcon(row.createSpan({ cls: 'journal-prayer-card-person-icon' }), person.target ? 'link' : 'unlink');
		const name = row.createSpan({ cls: 'journal-prayer-card-person-name', text: person.name });
		const target = person.target;
		if (!target) return;
		// Keep presses on the name away from the card (tap there = prayed).
		for (const type of ['pointerdown', 'click', 'contextmenu'] as const)
			name.addEventListener(type, (evt) => evt.stopPropagation());
		on_press(
			name,
			() => void this.app.workspace.getLeaf('tab').openFile(target),
			(at) => this.show_menu(subject, at),
		);
	}

	/** Short state: prayed today, due, or the next due date. */
	private state_text(subject: Subject): string {
		if (subject.prayed_today) return t('prayer.view.prayed_today');
		if (subject.paused) return t('prayer.view.paused');
		if (subject.due) return t('prayer.view.due_now');
		return subject.next ? display_date(subject.next, getLanguage(), { day: 'numeric', month: 'short' }) : '';
	}

	/** Log a prayer or take it back, then reload. */
	private async toggle(subject: Subject): Promise<void> {
		await this.log.toggle(subject.file, this.today, subject.prayed_today);
		await this.reload();
	}

	/** Menu of a subject. */
	private show_menu(subject: Subject, at: PressPoint): Menu {
		const menu = new Menu();
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.add_request'))
				.setIcon('plus')
				.onClick(() => this.actions.ask_add(subject.file)),
		);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.edit_note'))
				.setIcon('pencil')
				.onClick(() => ask_edit_prayer_note(this.app, this.settings(), subject.file, subject.person)),
		);
		menu.addItem((item) =>
			item
				.setTitle(t(subject.note_paused ? 'prayer.view.resume' : 'prayer.view.pause'))
				.setIcon(subject.note_paused ? 'play' : 'pause')
				.onClick(() => void write_prayer_note_changes(this.app, subject.file, { paused: !subject.note_paused })),
		);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.open_note'))
				.setIcon('file-text')
				.onClick(() => void this.app.workspace.getLeaf('tab').openFile(subject.file)),
		);
		if (subject.open.length > 0) menu.addSeparator();
		for (const request of subject.open) {
			menu.addItem((item) =>
				item
					.setTitle(t('prayer.view.request_more', { text: short_text(request.text) }))
					.setIcon('list-checks')
					.onClick((evt) => this.open_request_menu(subject, request, at, evt)),
			);
		}
		menu.showAtPosition(at);
		return menu;
	}

	/**
	 * Request menu above the card menu. Obsidian closes the card menu on every item click, so it is
	 * shown again right away behind the request menu; it stays when the request menu is dismissed and
	 * closes when an item is chosen. Only one request menu is open: an older one closes silently.
	 */
	private open_request_menu(subject: Subject, request: PrayerRequest, at: PressPoint, evt: MouseEvent | KeyboardEvent): void {
		const previous = this.request_menu;
		if (previous) {
			previous.silent = true;
			previous.menu?.hide();
		}
		const pos = evt instanceof MouseEvent && (evt.clientX || evt.clientY) ? { x: evt.clientX, y: evt.clientY } : at;
		const behind = this.show_menu(subject, at);
		// Opened after the card menu, so it lies on top.
		window.setTimeout(() => {
			const handle: { menu: Menu | null; silent: boolean } = { menu: null, silent: false };
			handle.menu = this.actions.show_request_menu(subject.file, request, pos, (keep) => {
				if (handle.silent) return;
				if (this.request_menu === handle) this.request_menu = null;
				if (!keep) behind.hide();
			});
			this.request_menu = handle;
		}, 0);
	}
}

/** Texts the search of tab "all" looks at: title, person, open requests and requests to ask. */
function search_texts(subject: Subject): string[] {
	return [subject.title, subject.person?.name ?? '', ...subject.open.map((r) => r.text), ...subject.asks.map((r) => r.text)];
}

/** Open the prayer overview in a tab, reusing an open one. */
export async function open_prayer_view(app: App): Promise<void> {
	const leaf = app.workspace.getLeavesOfType(PRAYER_VIEW_TYPE)[0] ?? app.workspace.getLeaf('tab');
	if (!(leaf.view instanceof PrayerView)) await leaf.setViewState({ type: PRAYER_VIEW_TYPE, active: true });
	await app.workspace.revealLeaf(leaf);
}
