import { getLanguage, Plugin } from 'obsidian';
import { set_language, t } from './i18n';
import { DayView } from './journal/day_view';
import { journal_editor_extensions } from './journal/editor_extensions';
import { DAY_VIEW_TYPE, Journal } from './journal/journal';
import { format_date } from './journal/journal_path';
import { DEFAULT_SETTINGS, parse_settings, type PluginSettings } from './settings';
import { SettingsTab } from './settings_tab';

/** Plugin entry: lifecycle and registration only, logic lives in modules. */
export default class MainPlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };
	journal = new Journal(this.app, () => this.settings);

	async onload(): Promise<void> {
		set_language(getLanguage());
		await this.load_settings();
		this.addSettingTab(new SettingsTab(this.app, this));
		this.registerView(DAY_VIEW_TYPE, (leaf) => new DayView(leaf, this.journal));
		this.registerEditorExtension(journal_editor_extensions(this.journal));
		this.registerEvent(this.app.workspace.on('file-open', () => this.journal.schedule_clean_up()));
		this.registerEvent(this.app.workspace.on('layout-change', () => this.journal.schedule_clean_up()));
		this.addCommand({
			id: 'open-today',
			name: t('command.open_today'),
			callback: () => void this.journal.open_day(format_date(new Date())),
		});
	}

	onunload(): void {
		this.journal.schedule_clean_up.cancel();
	}

	/** Load and validate settings from data.json. */
	async load_settings(): Promise<void> {
		this.settings = parse_settings(await this.loadData());
	}

	/** Persist the current settings to data.json and refresh open editors. */
	async save_settings(): Promise<void> {
		await this.saveData(this.settings);
		this.app.workspace.updateOptions();
	}
}
