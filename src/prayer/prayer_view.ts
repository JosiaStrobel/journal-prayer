import { type App, debounce, getIcon, getLanguage, ItemView, Menu, setIcon, type TFile, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { display_date, format_date } from '../shared/dates';
import { on_press, type PressPoint } from '../views/press';
import { group_by_list, sort_answered } from './overview';
import type { PrayerLogStore } from './prayer_log_store';
import { type RequestActions, short_text } from './request_actions';
import type { PrayerRequest } from './requests';
import { ask_link_person } from './subject_link';
import { type LinkedPerson, load_subjects, type Subject } from './subjects';

/** View type of the prayer overview. */
export const PRAYER_VIEW_TYPE = 'journal-prayer-overview';

/** First available icon of the candidates (names differ between Obsidian versions). */
export function prayer_icon(): string {
	return ['heart-handshake', 'hand-heart', 'heart'].find((name) => getIcon(name) !== null) ?? 'heart';
}

type Tab = 'due' | 'all' | 'answered';

const TABS: readonly Tab[] = ['due', 'all', 'answered'];

/** Prayer overview: due and all subjects by list (tap = prayed, hold = menu) and answered requests. */
export class PrayerView extends ItemView {
	private tab: Tab = 'due';
	private today = format_date(new Date());
	private subjects: Subject[] = [];

	constructor(
		leaf: WorkspaceLeaf,
		private readonly settings: () => PluginSettings,
		private readonly log: PrayerLogStore,
		private readonly actions: RequestActions,
	) {
		super(leaf);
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

	/** Draw tabs and groups. */
	private render(): void {
		const el = this.contentEl;
		el.empty();
		el.addClass('journal-prayer-overview');
		if (this.tab === 'answered') {
			this.render_tabs(el);
			this.render_answered(el);
			return;
		}
		const shown = this.tab === 'due' ? this.subjects.filter((s) => s.due || s.prayed_today) : this.subjects;
		this.render_tabs(el);
		if (shown.length === 0) {
			const empty = this.subjects.length === 0 ? t('prayer.view.no_notes') : t('prayer.view.none_due');
			el.createDiv({ cls: 'journal-prayer-empty', text: empty });
			return;
		}
		for (const group of group_by_list(shown, (s) => s.list, this.settings().prayerLists)) {
			el.createEl('h4', { cls: 'journal-prayer-list-heading', text: group.list || t('prayer.view.no_list') });
			for (const subject of group.items) this.render_card(el, subject);
		}
	}

	/** Tab buttons with the number of due subjects. */
	private render_tabs(el: HTMLElement): void {
		const bar = el.createDiv({ cls: 'journal-prayer-tabs' });
		const open = this.subjects.filter((s) => s.due && !s.prayed_today).length;
		const tabs: [Tab, string][] = [
			['due', t('prayer.view.due', { count: open })],
			['all', t('prayer.view.all')],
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

	/** One subject: title, state, linked person (tab "all") and open requests. */
	private render_card(el: HTMLElement, subject: Subject): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		card.toggleClass('is-done', subject.prayed_today);
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check' }), subject.prayed_today ? 'check-circle-2' : 'circle');
		head.createSpan({ cls: 'journal-prayer-card-title', text: subject.title });
		head.createSpan({ cls: 'journal-prayer-card-state', text: this.state_text(subject) });
		if (this.tab === 'all' && subject.person) this.render_person(card, subject, subject.person);
		if (subject.open.length > 0) {
			const list = card.createEl('ul', { cls: 'journal-prayer-card-requests' });
			for (const request of subject.open) list.createEl('li', { text: request.text });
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
		if (subject.due) return t('prayer.view.due_now');
		return subject.next ? display_date(subject.next, getLanguage(), { day: 'numeric', month: 'short' }) : '';
	}

	/** Log a prayer or take it back, then reload. */
	private async toggle(subject: Subject): Promise<void> {
		await this.log.toggle(subject.file, this.today, subject.prayed_today);
		await this.reload();
	}

	/** Menu of a subject. */
	private show_menu(subject: Subject, at: PressPoint): void {
		const menu = new Menu();
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.open_note'))
				.setIcon('file-text')
				.onClick(() => void this.app.workspace.getLeaf('tab').openFile(subject.file)),
		);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.add_request'))
				.setIcon('plus')
				.onClick(() => this.actions.ask_add(subject.file)),
		);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.link_person'))
				.setIcon('user')
				.onClick(() => ask_link_person(this.app, this.settings(), subject.file)),
		);
		if (subject.open.length > 0) menu.addSeparator();
		for (const request of subject.open) {
			menu.addItem((item) =>
				item
					.setTitle(t('prayer.view.mark_answered', { text: short_text(request.text) }))
					.setIcon('check')
					.onClick(() => this.actions.ask_answer(subject.file, request)),
			);
		}
		menu.showAtPosition(at);
	}

	/** Answered requests of all subjects, newest first. */
	private render_answered(el: HTMLElement): void {
		const items = sort_answered(
			this.subjects.flatMap((subject) => subject.requests.filter((r) => r.answered).map((request) => ({ subject, request }))),
			(item) => item.request.answered_on,
		);
		if (items.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.none_answered') });
			return;
		}
		for (const { subject, request } of items) this.render_answered_card(el, subject, request);
	}

	/** One answered request: text, date, subject and notes; tap = open at the line, hold = menu. */
	private render_answered_card(el: HTMLElement, subject: Subject, request: PrayerRequest): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check is-answered' }), 'check-circle-2');
		head.createSpan({ cls: 'journal-prayer-card-title', text: request.text });
		const date = request.answered_on ? display_date(request.answered_on, getLanguage()) : t('prayer.view.no_date');
		head.createSpan({ cls: 'journal-prayer-card-state', text: date });
		card.createDiv({ cls: 'journal-prayer-card-subject', text: subject.title });
		const notes = request.notes.filter((n) => n.trim() !== '');
		if (notes.length > 0) {
			const box = card.createDiv({ cls: 'journal-prayer-card-notes' });
			for (const note of notes) box.createDiv({ text: note.replace(/^[-*+][ \t]+/, '') });
		}
		on_press(
			card,
			() => void this.open_at(subject.file, request.line),
			(at) => {
				const menu = new Menu();
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.open_note'))
						.setIcon('file-text')
						.onClick(() => void this.open_at(subject.file, request.line)),
				);
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.take_back'))
						.setIcon('undo-2')
						.onClick(() => void this.actions.unanswer(subject.file, request)),
				);
				menu.showAtPosition(at);
			},
		);
	}

	/** Open a note in a new tab at a line. */
	private async open_at(file: TFile, line: number): Promise<void> {
		await this.app.workspace.getLeaf('tab').openFile(file, { eState: { line } });
	}
}

/** Open the prayer overview in a tab, reusing an open one. */
export async function open_prayer_view(app: App): Promise<void> {
	const leaf = app.workspace.getLeavesOfType(PRAYER_VIEW_TYPE)[0] ?? app.workspace.getLeaf('tab');
	if (!(leaf.view instanceof PrayerView)) await leaf.setViewState({ type: PRAYER_VIEW_TYPE, active: true });
	await app.workspace.revealLeaf(leaf);
}
