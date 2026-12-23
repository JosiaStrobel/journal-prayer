import { getLanguage, Notice, Plugin, TFile } from 'obsidian';
import { FormatWriter } from './ai/format_writer';
import { set_language, t } from './i18n';
import { DayView } from './journal/day_view';
import { journal_editor_extensions } from './journal/editor_extensions';
import { EventIndex } from './journal/event_index';
import { DAY_VIEW_TYPE, Journal } from './journal/journal';
import { JournalIndex } from './journal/journal_index';
import { copy_journal_link } from './journal/journal_link';
import { choose_day, open_today } from './journal/new_entry';
import { ask_new_event } from './journal/new_event';
import { JournalNoteDisplay } from './journal/note_display';
import { JOURNAL_VIEW_TYPE, JournalView, open_journal_view } from './journal/journal_view';
import { set_date_format } from './views/date_text';
import { journal_icon } from './views/icons';
import { PrayerLogStore } from './prayer/prayer_log_store';
import { ask_add_request } from './prayer/prayer_note_pick';
import { RequestActions } from './prayer/request_actions';
import { ask_new_prayer_note, in_prayer_folder, is_prayer_note } from './prayer/prayer_notes';
import { set_prayer_title } from './prayer/note_suggest';
import { open_prayer_view, PRAYER_VIEW_TYPE, prayer_icon, PrayerView } from './prayer/prayer_view';
import { default_settings, parse_settings, type PluginSettings } from './settings';
import { SettingsTab } from './settings_tab';
import { copy_note_link, copy_note_name } from './shared/clipboard';

/** Plugin entry: lifecycle and registration only, logic lives in modules. */
export default class MainPlugin extends Plugin {
	/** Defaults for the Obsidian language; set in `onload`. */
	defaults: PluginSettings = default_settings('en');
	settings: PluginSettings = default_settings('en');
	journal = new Journal(this.app, () => this.settings);
	readonly journal_index = new JournalIndex(this.app, this.journal);
	readonly event_index = new EventIndex(this.app, () => this.settings);
	readonly note_display = new JournalNoteDisplay(this.app, this.journal, this.event_index, this.journal_index, () => this.settings);
	prayer_log = new PrayerLogStore(this.app, () => this.settings);
	requests = new RequestActions(this.app, this.journal);
	readonly ai_format = new FormatWriter(this.app, () => this.settings);

	async onload(): Promise<void> {
		set_language(getLanguage());
		this.defaults = default_settings(getLanguage());
		await this.load_settings();
		this.addSettingTab(new SettingsTab(this.app, this));
		this.registerView(DAY_VIEW_TYPE, (leaf) => new DayView(leaf, this.journal, this.event_index));
		this.registerView(PRAYER_VIEW_TYPE, (leaf) => new PrayerView(leaf, () => this.settings, () => this.save_settings(), this.prayer_log, this.requests));
		this.registerView(JOURNAL_VIEW_TYPE, (leaf) => new JournalView(leaf, this.journal, this.journal_index, this.event_index, () => this.settings));
		this.addRibbonIcon(journal_icon(), t('command.open_journal_overview'), () => void open_journal_view(this.app));
		this.addRibbonIcon(prayer_icon(), t('command.open_prayer_overview'), () => void open_prayer_view(this.app));
		this.registerEditorExtension(journal_editor_extensions(this.journal));
		this.registerEvent(this.app.workspace.on('file-open', () => this.journal.schedule_clean_up()));
		this.registerEvent(this.app.workspace.on('layout-change', () => this.journal.schedule_clean_up()));
		this.addCommand({
			id: 'open-today',
			name: t('command.open_today'),
			callback: () => open_today(this.app, this.journal, () => this.app.workspace.getLeaf(false)),
		});
		this.addCommand({
			id: 'open-day',
			name: t('command.open_day'),
			callback: () => choose_day(this.app, this.journal, () => this.app.workspace.getLeaf(false)),
		});
		this.addCommand({
			id: 'new-event',
			name: t('command.new_event'),
			callback: () => {
				const file = this.app.workspace.getActiveFile();
				const date = file ? this.journal.date_of(file.path) : null;
				ask_new_event(this.app, this.journal, () => this.app.workspace.getLeaf(false), date);
			},
		});
		this.addCommand({
			id: 'open-journal-overview',
			name: t('command.open_journal_overview'),
			callback: () => void open_journal_view(this.app),
		});
		this.addCommand({
			id: 'open-prayer-overview',
			name: t('command.open_prayer_overview'),
			callback: () => void open_prayer_view(this.app),
		});
		this.addCommand({
			id: 'new-prayer-note',
			name: t('command.new_prayer_note'),
			callback: () => ask_new_prayer_note(this.app, this.settings),
		});
		this.addCommand({
			id: 'add-prayer-request',
			name: t('command.add_prayer_request'),
			callback: () => {
				const file = this.app.workspace.getActiveFile();
				const active = file && is_prayer_note(this.app, this.settings, file) ? file : null;
				ask_add_request(this.app, this.settings, this.requests, active);
			},
		});
		this.addCommand({
			id: 'copy-note-name',
			name: t('command.copy_note_name'),
			checkCallback: (checking) => this.with_active_note(checking, (file) => void copy_note_name(this.app, file)),
		});
		this.addCommand({
			id: 'copy-note-link',
			name: t('command.copy_note_link'),
			checkCallback: (checking) => this.with_active_note(checking, (file) => void this.copy_link(file, false)),
		});
		this.addCommand({
			id: 'copy-journal-link-long',
			name: t('command.copy_journal_link_long'),
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || !this.journal.is_journal(file.path)) return false;
				if (!checking) void this.copy_link(file, true);
				return true;
			},
		});
		this.addCommand({
			id: 'write-ai-format-file',
			name: t('command.write_ai_format_file'),
			callback: () => void this.write_ai_format(),
		});
		this.ai_format.attach(this);
		this.journal.attach(this);
		this.journal_index.attach(this);
		this.event_index.attach(this);
		this.note_display.attach(this);
		this.registerEvent(
			this.app.workspace.on('file-menu', (menu, file) => {
				if (!(file instanceof TFile) || file.extension !== 'md' || in_prayer_folder(this.settings, file)) return;
				if (this.journal.is_journal(file.path)) return;
				menu.addItem((item) =>
					item
						.setTitle(t('menu.new_prayer_note'))
						.setIcon('heart-handshake')
						.onClick(() => ask_new_prayer_note(this.app, this.settings, { person: file })),
				);
			}),
		);
	}

	onunload(): void {
		this.journal.schedule_clean_up.cancel();
	}

	/** Copy a link to a note; journal notes with full path and the date (or `long` title) as text. */
	private async copy_link(file: TFile, long: boolean): Promise<void> {
		const date = this.journal.date_of(file.path);
		if (date) await copy_journal_link(this.journal, file, date, long);
		else await copy_note_link(this.app, file);
	}

	/** Command check: run `action` on the active Markdown note; false if there is none. */
	private with_active_note(checking: boolean, action: (file: TFile) => void): boolean {
		const file = this.app.workspace.getActiveFile();
		if (!file || file.extension !== 'md') return false;
		if (!checking) action(file);
		return true;
	}

	/** Command: write the AI format file now and report the path. */
	private async write_ai_format(): Promise<void> {
		try {
			new Notice(t('notice.ai_format_file_written', { path: await this.ai_format.write() }));
		} catch (error) {
			console.error('Journal and Prayer: writing the AI format file failed', error);
			new Notice(t('notice.ai_format_file_failed'));
		}
	}

	/**
	 * Load and validate settings from data.json. On the first start the defaults of the current
	 * language are saved at once, so a later language change keeps the section headings.
	 */
	async load_settings(): Promise<void> {
		const raw: unknown = await this.loadData();
		this.settings = parse_settings(raw, this.defaults);
		if (raw === null || raw === undefined) await this.saveData(this.settings);
		set_date_format(this.settings.dateFormat);
		set_prayer_title(this.settings.prayerTitle);
	}

	/** Persist the current settings to data.json and refresh open editors. */
	async save_settings(): Promise<void> {
		await this.saveData(this.settings);
		set_date_format(this.settings.dateFormat);
		set_prayer_title(this.settings.prayerTitle);
		this.app.workspace.updateOptions();
		this.note_display.update();
		this.ai_format.schedule();
		for (const leaf of this.app.workspace.getLeavesOfType(PRAYER_VIEW_TYPE)) {
			if (leaf.view instanceof PrayerView) void leaf.view.refresh();
		}
		for (const leaf of this.app.workspace.getLeavesOfType(JOURNAL_VIEW_TYPE)) {
			if (leaf.view instanceof JournalView) void leaf.view.refresh();
		}
	}
}
