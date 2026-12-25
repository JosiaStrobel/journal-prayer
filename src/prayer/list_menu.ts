/** Menu of a prayer list heading and adding lists: rename, order, pause, delete. */

import { type App, Notice, type TFile } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { ConfirmModal } from '../views/confirm_modal';
import { add_menu_item, dom_menu } from '../views/menu_tooltips';
import type { PressPoint } from '../views/press';
import { add_list, can_move_list, clean_list_name, type ListSettings, move_list, remove_list, rename_list } from './list_settings';
import { edit_prayer_note } from './note_edit';
import { ask_new_prayer_note, is_prayer_note } from './prayer_notes';
import { TextModal } from './text_modal';

/** List menu of the prayer overview; every change is saved at once (the view redraws). */
export class ListMenu {
	constructor(
		private readonly app: App,
		private readonly settings: () => PluginSettings,
		private readonly save_settings: () => Promise<void>,
	) {}

	/** Menu of list `list` at `at`; moving reopens it there with the new order. */
	show(list: string, at: PressPoint): void {
		const settings = this.settings();
		const configured = settings.prayerLists.includes(list);
		const paused = settings.pausedLists.includes(list);
		const menu = dom_menu();
		if (!configured) {
			add_menu_item(menu, t('prayer.list.add_unlisted'), 'list-plus', 'cyan', () => {
				const lists = add_list(settings.prayerLists, list);
				if (lists) void this.store({ prayerLists: lists, pausedLists: settings.pausedLists });
			});
		}
		add_menu_item(menu, t('prayer.list.rename'), 'pencil', 'blue', () => this.ask_rename(list));
		// A list that is not configured joins the configured lists when moved.
		for (const [delta, key, icon] of [
			[-1, 'prayer.list.move_up', 'arrow-up'],
			[1, 'prayer.list.move_down', 'arrow-down'],
		] as const) {
			menu.addItem((item) =>
				item
					.setTitle(t(key))
					.setIcon(icon)
					.setDisabled(!can_move_list(settings.prayerLists, list, delta))
					.onClick(() => void this.move(list, delta, at)),
			);
		}
		add_menu_item(menu, t(paused ? 'prayer.view.resume_list' : 'prayer.view.pause_list'), paused ? 'play' : 'pause', 'orange', () =>
			void this.set_paused(list, !paused),
		);
		add_menu_item(menu, t('prayer.list.add_note'), 'user-plus', 'green', () =>
			ask_new_prayer_note(this.app, this.settings(), { list, open: false }),
		);
		if (configured) {
			menu.addSeparator();
			add_menu_item(menu, t('prayer.list.delete'), 'trash-2', 'red', () => this.ask_delete(list));
		}
		menu.showAtPosition(at);
	}

	/** Ask for the name of a new list and append it. */
	ask_add(): void {
		new TextModal(
			this.app,
			{ title: t('prayer.list.add_title'), label: '', placeholder: t('prayer.list.name'), button: t('prayer.list.add_button'), optional: false },
			(value) => {
				const lists = add_list(this.settings().prayerLists, value);
				if (!lists) {
					new Notice(t('notice.list_exists', { list: clean_list_name(value) }));
					return;
				}
				void this.store({ prayerLists: lists, pausedLists: this.settings().pausedLists });
			},
		).open();
	}

	/** Move a list one place (adding it if not configured) and reopen the menu at the same point. */
	private async move(list: string, delta: -1 | 1, at: PressPoint): Promise<void> {
		const settings = this.settings();
		settings.prayerLists = move_list(settings.prayerLists, list, delta);
		this.show(list, at);
		await this.save_settings();
	}

	/** Pause or resume a list (also lists that are not configured). */
	private async set_paused(list: string, paused: boolean): Promise<void> {
		const settings = this.settings();
		const others = settings.pausedLists.filter((l) => l !== list);
		settings.pausedLists = paused ? [...others, list] : others;
		await this.save_settings();
	}

	/** Ask for the new name; with prayer notes in the list, confirm before changing them. */
	private ask_rename(list: string): void {
		new TextModal(
			this.app,
			{
				title: t('prayer.list.rename_title', { list }),
				label: '',
				placeholder: t('prayer.list.name'),
				button: t('prayer.list.rename_button'),
				optional: false,
				value: list,
			},
			(value) => {
				const next = clean_list_name(value);
				if (next === list) return;
				const lists = rename_list(this.settings(), list, next);
				if (!lists) {
					new Notice(t('notice.list_exists', { list: next }));
					return;
				}
				const notes = this.notes_of(list);
				const run = (): void => void this.rename(lists, notes, next);
				if (notes.length === 0) run();
				else
					new ConfirmModal(
						this.app,
						t('prayer.list.rename_title', { list }),
						t('prayer.list.rename_confirm', { count: notes.length, old: list, next }),
						t('prayer.list.rename_button'),
						run,
					).open();
			},
		).open();
	}

	/** Store the renamed lists, then write `prayer-list` line by line; report skipped notes. */
	private async rename(lists: ListSettings, notes: readonly TFile[], next: string): Promise<void> {
		await this.store(lists);
		let skipped = 0;
		for (const file of notes) {
			try {
				let unsafe = false;
				await this.app.vault.process(file, (text) => {
					const result = edit_prayer_note(text, { list: next });
					if (result === null) unsafe = true;
					return result ?? text;
				});
				if (unsafe) skipped++;
			} catch (error) {
				skipped++;
				console.error('journal-prayer: renaming the list of a prayer note failed', error);
			}
		}
		if (skipped > 0) new Notice(t('notice.list_rename_skipped', { count: skipped }));
	}

	/** Remove a configured list from the settings; with prayer notes in it, confirm first. */
	private ask_delete(list: string): void {
		const run = (): void => void this.store(remove_list(this.settings(), list));
		const count = this.notes_of(list).length;
		if (count === 0) run();
		else
			new ConfirmModal(
				this.app,
				t('prayer.list.delete_title', { list }),
				t('prayer.list.delete_confirm', { count, list }),
				t('prayer.list.delete_button'),
				run,
			).open();
	}

	/** Prayer notes whose `prayer-list` is `list`. */
	private notes_of(list: string): TFile[] {
		const settings = this.settings();
		return this.app.vault.getMarkdownFiles().filter((file) => {
			if (!is_prayer_note(this.app, settings, file)) return false;
			const value: unknown = this.app.metadataCache.getFileCache(file)?.frontmatter?.['prayer-list'];
			return typeof value === 'string' && value.trim() === list;
		});
	}

	/** Save changed lists. */
	private async store(lists: ListSettings): Promise<void> {
		const settings = this.settings();
		settings.prayerLists = lists.prayerLists;
		settings.pausedLists = lists.pausedLists;
		await this.save_settings();
	}
}
