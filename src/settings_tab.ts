import { type App, PluginSettingTab, Setting } from 'obsidian';
import { t } from './i18n';
import type MainPlugin from './main';

/** Settings tab of the plugin. */
export class SettingsTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: MainPlugin,
	) {
		super(app, plugin);
	}

	/** Build the settings UI. */
	display(): void {
		this.containerEl.empty();
		new Setting(this.containerEl)
			.setName(t('settings.example.name'))
			.setDesc(t('settings.example.desc'))
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.exampleFlag).onChange(async (value) => {
					this.plugin.settings.exampleFlag = value;
					await this.plugin.save_settings();
				}),
			);
	}
}
