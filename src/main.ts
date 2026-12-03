import { getLanguage, Notice, Plugin } from 'obsidian';
import { set_language, t } from './i18n';
import { DEFAULT_SETTINGS, parse_settings, type PluginSettings } from './settings';
import { SettingsTab } from './settings_tab';

/** Plugin entry: lifecycle and registration only, logic lives in modules. */
export default class MainPlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };

	async onload(): Promise<void> {
		set_language(getLanguage());
		await this.load_settings();
		this.addSettingTab(new SettingsTab(this.app, this));
		this.addCommand({
			id: 'hello',
			name: t('command.hello'),
			callback: () => new Notice(t('notice.hello', { plugin: this.manifest.name })),
		});
	}

	/** Load and validate settings from data.json. */
	async load_settings(): Promise<void> {
		this.settings = parse_settings(await this.loadData());
	}

	/** Persist the current settings to data.json. */
	async save_settings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
