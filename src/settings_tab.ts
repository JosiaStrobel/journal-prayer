import { type App, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { t } from './i18n';
import type MainPlugin from './main';
import { DEFAULT_SETTINGS, new_section_id, parse_settings, type SectionDef } from './settings';

/** Settings tab of the plugin, built with the declarative settings API. */
export class SettingsTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: MainPlugin,
	) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const sections = this.plugin.settings.sections;
		return [
			{
				type: 'group',
				heading: t('settings.group.journal'),
				items: [
					{
						name: t('settings.journal_folder.name'),
						desc: t('settings.journal_folder.desc'),
						control: {
							type: 'folder',
							key: 'journalFolder',
							defaultValue: DEFAULT_SETTINGS.journalFolder,
							placeholder: DEFAULT_SETTINGS.journalFolder,
						},
					},
					{ name: t('settings.sections.heading'), desc: t('settings.sections.desc') },
				],
			},
			{
				type: 'list',
				emptyState: t('settings.sections.empty'),
				items: sections.map((section, index) => ({
					name: section.heading,
					render: (setting: Setting) => this.render_section(setting, index),
				})),
				onReorder: (from, to) =>
					void this.update_sections((list) => list.splice(to, 0, ...list.splice(from, 1))),
				onDelete: (index) => void this.update_sections((list) => list.splice(index, 1)),
				addItem: {
					name: t('settings.sections.add'),
					action: () =>
						void this.update_sections((list) =>
							list.push({ id: new_section_id(list), heading: this.unused_heading(list), hint: '' }),
						),
				},
			},
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	/** Store a changed value through the settings parser, so invalid input never persists. */
	async setControlValue(key: string, value: unknown): Promise<void> {
		this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value });
		await this.plugin.save_settings();
	}

	/** One section row: heading and hint as text fields. */
	private render_section(setting: Setting, index: number): void {
		const section = this.plugin.settings.sections[index];
		if (!section) return;
		setting.addText((text) =>
			text
				.setPlaceholder(t('settings.sections.heading_placeholder'))
				.setValue(section.heading)
				.onChange(async (value) => {
					await this.update_section(index, { heading: value });
					setting.setName(this.plugin.settings.sections[index]?.heading ?? '');
				}),
		);
		setting.addText((text) =>
			text
				.setPlaceholder(t('settings.sections.hint_placeholder'))
				.setValue(section.hint)
				.onChange((value) => this.update_section(index, { hint: value })),
		);
	}

	/** Change one section; an empty or duplicate heading is not stored. */
	private async update_section(index: number, change: Partial<SectionDef>): Promise<void> {
		const list = this.plugin.settings.sections.map((s) => ({ ...s }));
		const section = list[index];
		if (!section) return;
		Object.assign(section, change);
		const parsed = parse_settings({ ...this.plugin.settings, sections: list });
		if (parsed.sections.length !== list.length) return;
		this.plugin.settings = parsed;
		await this.plugin.save_settings();
	}

	/** Change the section list, save it and redraw the tab. */
	private async update_sections(change: (list: SectionDef[]) => void): Promise<void> {
		const list = this.plugin.settings.sections.map((s) => ({ ...s }));
		change(list);
		this.plugin.settings = parse_settings({ ...this.plugin.settings, sections: list });
		await this.plugin.save_settings();
		this.update();
	}

	/** Heading for a new section that no other section uses. */
	private unused_heading(list: readonly SectionDef[]): string {
		const base = t('settings.sections.new_heading');
		let name = base;
		for (let n = 2; list.some((s) => s.heading === name); n++) name = `${base} ${n}`;
		return name;
	}
}
