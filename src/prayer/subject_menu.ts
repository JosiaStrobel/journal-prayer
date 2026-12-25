import { type App, type Menu, Notice } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { copy_note_link, copy_note_name } from '../shared/clipboard';
import { ConfirmModal } from '../views/confirm_modal';
import { first_icon } from '../views/icons';
import { dom_menu, in_sidebar_web_view, item_color } from '../views/menu_tooltips';
import type { PressPoint } from '../views/press';
import { ask_edit_prayer_note, write_prayer_note_changes } from './edit_prayer_modal';
import { type RequestActions, short_text } from './request_actions';
import type { PrayerRequest } from './requests';
import type { Subject } from './subjects';

/** Card menu of a subject in the prayer overview, with a request menu above it. */
export class SubjectMenu {
	/** The open request menu; `silent` once replaced by another one. */
	private request_menu: { menu: Menu | null; silent: boolean } | null = null;

	constructor(
		private readonly app: App,
		private readonly settings: () => PluginSettings,
		private readonly actions: RequestActions,
		/** Log a prayer or take it back. */
		private readonly toggle: (subject: Subject) => void,
	) {}

	/**
	 * Show the card menu of a subject; with `pray`, its first item opens the prayer detail. The
	 * requests are listed unless `requests` is false (e.g. in the detail, where they are visible).
	 */
	show(subject: Subject, at: PressPoint, pray?: () => void, requests = true): Menu {
		const menu = dom_menu();
		if (pray)
			menu.addItem((item) =>
				item
					.setTitle(t('prayer.view.pray'))
					.setIcon(first_icon('hand-heart', 'heart-handshake', 'heart'))
					.onClick(pray),
			);
		menu.addItem((item) =>
			item
				.setTitle(t(subject.prayed_today ? 'prayer.view.take_back_prayer' : 'prayer.view.mark_prayed'))
				.setIcon(subject.prayed_today ? 'undo-2' : 'check-circle-2')
				.onClick(() => this.toggle(subject)),
		);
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
		if (subject.list !== '')
			menu.addItem((item) =>
				item
					.setTitle(t('prayer.view.remove_from_list'))
					.setIcon(first_icon('list-x', 'list-minus', 'x'))
					.onClick(() => void write_prayer_note_changes(this.app, subject.file, { list: '' })),
			);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.open_note'))
				.setIcon('file-text')
				.onClick(() => void this.app.workspace.getLeaf('tab').openFile(subject.file)),
		);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.copy_name'))
				.setIcon('copy')
				.onClick(() => void copy_note_name(this.app, subject.file)),
		);
		menu.addItem((item) =>
			item
				.setTitle(t('prayer.view.copy_link'))
				.setIcon('link')
				.onClick(() => void copy_note_link(this.app, subject.file)),
		);
		menu.addSeparator();
		menu.addItem((item) => {
			item
				.setTitle(t('prayer.view.delete_note'))
				.setIcon('trash-2')
				.onClick(() => this.ask_delete(subject));
			item_color(item, 'red');
		});
		const listed = requests ? subject.open : [];
		if (listed.length > 0) menu.addSeparator();
		for (const request of listed) {
			menu.addItem((item) =>
				item
					.setTitle(t('prayer.view.request_more', { text: short_text(request.text) }))
					.setIcon('list-checks')
					.onClick((evt) => this.open_request_menu(subject, request, at, evt, pray)),
			);
		}
		menu.showAtPosition(at);
		return menu;
	}

	/** Confirm, then move the prayer note to the trash (Obsidian's "Deleted files" setting); links stay. */
	private ask_delete(subject: Subject): void {
		new ConfirmModal(
			this.app,
			t('prayer.delete.title'),
			t('prayer.delete.confirm', { name: subject.title, count: subject.requests.length }),
			t('prayer.delete.button'),
			() => void this.delete(subject),
		).open();
	}

	/** Move the note to the trash; report failures. */
	private async delete(subject: Subject): Promise<void> {
		try {
			await this.app.fileManager.trashFile(subject.file);
		} catch (error) {
			new Notice(t('notice.delete_failed'));
			console.error('journal-prayer: deleting prayer note failed', error);
		}
	}

	/**
	 * Request menu above the card menu. Obsidian closes the card menu on every item click, so it is
	 * shown again right away behind the request menu; it stays when the request menu is dismissed and
	 * closes when an item is chosen. Only one request menu is open: an older one closes silently.
	 */
	private open_request_menu(
		subject: Subject,
		request: PrayerRequest,
		at: PressPoint,
		evt: MouseEvent | KeyboardEvent,
		pray?: () => void,
	): void {
		const previous = this.request_menu;
		if (previous) {
			previous.silent = true;
			previous.menu?.hide();
		}
		const pos = evt instanceof MouseEvent && (evt.clientX || evt.clientY) ? { x: evt.clientX, y: evt.clientY } : at;
		// Native menus do not stack: there the card menu is not shown behind.
		const behind = in_sidebar_web_view() ? null : this.show(subject, at, pray);
		// Opened after the card menu, so it lies on top.
		window.setTimeout(() => {
			const handle: { menu: Menu | null; silent: boolean } = { menu: null, silent: false };
			handle.menu = this.actions.show_request_menu(subject.file, request, pos, (keep) => {
				if (handle.silent) return;
				if (this.request_menu === handle) this.request_menu = null;
				if (!keep) behind?.hide();
			});
			this.request_menu = handle;
		}, 0);
	}
}
