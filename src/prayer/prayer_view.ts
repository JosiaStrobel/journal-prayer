import { type App, debounce, getIcon, getLanguage, ItemView, Menu, setIcon, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { display_date, format_date } from '../shared/dates';
import { on_press, type PressPoint } from '../views/press';
import { group_by_list } from './overview';
import type { PrayerLogStore } from './prayer_log_store';
import { load_subjects, type Subject } from './subjects';

/** View type of the prayer overview. */
export const PRAYER_VIEW_TYPE = 'journal-prayer-overview';

/** First available icon of the candidates (names differ between Obsidian versions). */
export function prayer_icon(): string {
	return ['heart-handshake', 'hand-heart', 'heart'].find((name) => getIcon(name) !== null) ?? 'heart';
}

type Tab = 'due' | 'all';

/** Prayer overview: due and all subjects by list; tap = prayed, hold = menu. */
export class PrayerView extends ItemView {
	private tab: Tab = 'due';
	private today = format_date(new Date());
	private subjects: Subject[] = [];

	constructor(
		leaf: WorkspaceLeaf,
		private readonly settings: () => PluginSettings,
		private readonly log: PrayerLogStore,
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
		if (tab === 'due' || tab === 'all') this.tab = tab;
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

	/** One subject: title, state and open requests. */
	private render_card(el: HTMLElement, subject: Subject): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		card.toggleClass('is-done', subject.prayed_today);
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check' }), subject.prayed_today ? 'check-circle-2' : 'circle');
		head.createSpan({ cls: 'journal-prayer-card-title', text: subject.title });
		head.createSpan({ cls: 'journal-prayer-card-state', text: this.state_text(subject) });
		if (subject.open.length > 0) {
			const list = card.createEl('ul', { cls: 'journal-prayer-card-requests' });
			for (const text of subject.open) list.createEl('li', { text });
		}
		on_press(
			card,
			() => void this.toggle(subject),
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
		menu.showAtPosition(at);
	}
}

/** Open the prayer overview in a tab, reusing an open one. */
export async function open_prayer_view(app: App): Promise<void> {
	const leaf = app.workspace.getLeavesOfType(PRAYER_VIEW_TYPE)[0] ?? app.workspace.getLeaf('tab');
	if (!(leaf.view instanceof PrayerView)) await leaf.setViewState({ type: PRAYER_VIEW_TYPE, active: true });
	await app.workspace.revealLeaf(leaf);
}
