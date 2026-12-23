import { type App, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { t } from './i18n';
import type MainPlugin from './main';
import { load_device_name, save_device_name } from './prayer/device';
import { day_log_definitions } from './settings_day_logs';
import { clean_folder, new_section_id, NOTE_STYLES, parse_settings, type SectionDef } from './settings';

/** Control key of the device name; stored on the device, not in data.json. */
const DEVICE_KEY = 'deviceName';

/** Settings tab of the plugin, built with the declarative settings API. */
export class SettingsTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: MainPlugin,
	) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...this.journal_definitions(),
			...day_log_definitions(this.plugin, () => this.update()),
			...this.prayer_definitions(),
			this.general_definition(),
			this.ai_definition(),
		];
	}

	/** Journal group: folder, notes, calendar and the list of sections. */
	private journal_definitions(): SettingDefinitionItem[] {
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
							defaultValue: this.plugin.defaults.journalFolder,
							placeholder: this.plugin.defaults.journalFolder,
						},
					},
					{
						name: t('settings.event_folder.name'),
						desc: t('settings.event_folder.desc'),
						control: {
							type: 'folder',
							key: 'eventFolder',
							defaultValue: this.plugin.defaults.eventFolder,
							placeholder: this.plugin.defaults.eventFolder,
						},
					},
					{
						name: t('settings.title_format.name'),
						render: (setting: Setting) => this.render_moment_format(setting, 'titleFormat', t('settings.title_format.desc')),
					},
					{
						name: t('settings.note_style.name'),
						desc: t('settings.note_style.desc'),
						control: {
							type: 'dropdown',
							key: 'journalNoteStyle',
							defaultValue: this.plugin.defaults.journalNoteStyle,
							options: Object.fromEntries(NOTE_STYLES.map((style) => [style, t(`settings.note_style.${style}`)])),
						},
					},
					{
						name: t('settings.hide_properties.name'),
						desc: t('settings.hide_properties.desc'),
						control: { type: 'toggle', key: 'hideJournalProperties' },
					},
					{
						name: t('settings.on_this_day.name'),
						desc: t('settings.on_this_day.desc'),
						control: { type: 'toggle', key: 'showOnThisDay' },
					},
					{
						name: t('settings.sections.heading'),
						render: (setting: Setting) =>
							add_button(setting, t('settings.sections.desc'), t('settings.sections.add'), () =>
								void this.update_sections((list) =>
									list.push({ id: new_section_id(list), heading: this.unused_heading(list), hint: '' }),
								),
							),
					},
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
			},
		];
	}

	/** General group: format of short dates with a live sample. */
	private general_definition(): SettingDefinitionItem {
		return {
			type: 'group',
			heading: t('settings.group.general'),
			items: [
				{
					name: t('settings.date_format.name'),
					render: (setting: Setting) => this.render_moment_format(setting, 'dateFormat', t('settings.date_format.desc')),
				},
			],
		};
	}

	/** Date format row: moment.js format field, sample of today below the description. */
	private render_moment_format(setting: Setting, key: 'dateFormat' | 'titleFormat', text: string): void {
		const desc = createFragment((frag) => {
			frag.appendText(text + ' ');
			frag.createEl('a', { text: t('settings.date_format.syntax'), href: 'https://momentjs.com/docs/#/displaying/format/' });
			frag.createEl('br');
			frag.appendText(t('settings.date_format.sample') + ' ');
		});
		const sample = desc.createEl('b', { cls: 'u-pop' });
		setting.setDesc(desc);
		setting.addMomentFormat((format) =>
			format
				.setDefaultFormat(this.plugin.defaults[key])
				.setValue(this.plugin.settings[key] === this.plugin.defaults[key] ? '' : this.plugin.settings[key])
				.setSampleEl(sample)
				.onChange(async (value) => {
					this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value }, this.plugin.defaults);
					await this.plugin.save_settings();
				}),
		);
	}

	/** AI group: folder and format file toggle. */
	private ai_definition(): SettingDefinitionItem {
		return {
			type: 'group',
			heading: t('settings.group.ai'),
			items: [
				{
					name: t('settings.ai_folder.name'),
					desc: t('settings.ai_folder.desc'),
					control: {
						type: 'text',
						key: 'aiFolder',
						defaultValue: this.plugin.defaults.aiFolder,
						placeholder: this.plugin.defaults.aiFolder,
						validate: (value) =>
							clean_folder(value) === '' ? t('settings.ai_folder.invalid_empty') : undefined,
					},
				},
				{
					name: t('settings.ai_format_file.name'),
					desc: t('settings.ai_format_file.desc'),
					control: { type: 'toggle', key: 'aiFormatFile' },
				},
			],
		};
	}

	/** Prayer groups: notes and lists, then the prayer log of this device. */
	private prayer_definitions(): SettingDefinitionItem[] {
		const lists = this.plugin.settings.prayerLists;
		return [
			{
				type: 'group',
				heading: t('settings.group.prayer'),
				items: [
					{
						name: t('settings.prayer_folder.name'),
						control: {
							type: 'folder',
							key: 'prayerFolder',
							defaultValue: this.plugin.defaults.prayerFolder,
							placeholder: this.plugin.defaults.prayerFolder,
						},
					},
					{
						name: t('settings.prayer_title.name'),
						desc: t('settings.prayer_title.desc'),
						control: {
							type: 'text',
							key: 'prayerTitle',
							defaultValue: this.plugin.defaults.prayerTitle,
							placeholder: this.plugin.defaults.prayerTitle,
						},
					},
					{
						name: t('settings.person_tag.name'),
						desc: t('settings.person_tag.desc'),
						control: {
							type: 'text',
							key: 'personTag',
							defaultValue: this.plugin.defaults.personTag,
							placeholder: this.plugin.defaults.personTag,
						},
					},
					{
						name: t('settings.prayer_moc.name'),
						desc: t('settings.prayer_moc.desc'),
						control: {
							type: 'file',
							key: 'prayerMocNote',
							defaultValue: '',
							filter: (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.children !== undefined,
						},
					},
					{
						name: t('settings.round_age.name'),
						desc: t('settings.round_age.desc'),
						control: { type: 'toggle', key: 'showRoundAge' },
					},
					{
						name: t('settings.prayer_lists.heading'),
						render: (setting: Setting) =>
							add_button(setting, t('settings.prayer_lists.desc'), t('settings.prayer_lists.add'), () =>
								void this.update_lists((list) => list.push(this.unused_name(list))),
							),
					},
				],
			},
			{
				type: 'list',
				emptyState: t('settings.prayer_lists.empty'),
				items: lists.map((name, index) => ({
					name,
					render: (setting: Setting) => this.render_prayer_list(setting, index),
				})),
				onReorder: (from, to) => void this.update_lists((list) => list.splice(to, 0, ...list.splice(from, 1))),
				onDelete: (index) => void this.update_lists((list) => list.splice(index, 1)),
			},
			{
				type: 'group',
				heading: t('settings.group.prayer_log'),
				items: [
					{
						name: t('settings.prayer_log_folder.name'),
						desc: t('settings.prayer_log_folder.desc'),
						control: {
							type: 'folder',
							key: 'prayerLogFolder',
							defaultValue: this.plugin.defaults.prayerLogFolder,
							placeholder: this.plugin.defaults.prayerLogFolder,
						},
					},
					{
						name: t('settings.device_name.name'),
						desc: t('settings.device_name.desc'),
						control: { type: 'text', key: DEVICE_KEY, defaultValue: '' },
					},
				],
			},
		];
	}

	/** One prayer list row: name as a text field (empty or duplicate names are not stored) and active toggle (off = paused). */
	private render_prayer_list(setting: Setting, index: number): void {
		setting.addText((text) =>
			text.setValue(this.plugin.settings.prayerLists[index] ?? '').onChange(async (value) => {
				const old = this.plugin.settings.prayerLists[index] ?? '';
				const list = [...this.plugin.settings.prayerLists];
				list[index] = value;
				// A renamed list stays paused.
				const paused = this.plugin.settings.pausedLists.map((l) => (l === old ? value : l));
				const parsed = parse_settings({ ...this.plugin.settings, prayerLists: list, pausedLists: paused }, this.plugin.defaults);
				if (parsed.prayerLists.length !== list.length) return;
				this.plugin.settings = parsed;
				await this.plugin.save_settings();
				setting.setName(parsed.prayerLists[index] ?? '');
			}),
		);
		setting.addToggle((toggle) =>
			toggle
				.setTooltip(t('settings.prayer_lists.active'))
				.setValue(!this.plugin.settings.pausedLists.includes(this.plugin.settings.prayerLists[index] ?? ''))
				.onChange(async (value) => {
					const name = this.plugin.settings.prayerLists[index] ?? '';
					const others = this.plugin.settings.pausedLists.filter((l) => l !== name);
					this.plugin.settings.pausedLists = value ? others : [...others, name];
					await this.plugin.save_settings();
				}),
		);
	}

	/** Change the prayer lists, save them and redraw the tab. */
	private async update_lists(change: (list: string[]) => void): Promise<void> {
		const list = [...this.plugin.settings.prayerLists];
		change(list);
		this.plugin.settings = parse_settings({ ...this.plugin.settings, prayerLists: list }, this.plugin.defaults);
		await this.plugin.save_settings();
		this.update();
	}

	/** Name for a new prayer list that no other list uses. */
	private unused_name(list: readonly string[]): string {
		const base = t('settings.prayer_lists.new_name');
		let name = base;
		for (let n = 2; list.includes(name); n++) name = `${base} ${n}`;
		return name;
	}

	getControlValue(key: string): unknown {
		if (key === DEVICE_KEY) return load_device_name(this.app);
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	/** Store a changed value through the settings parser, so invalid input never persists. */
	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === DEVICE_KEY) return save_device_name(this.app, typeof value === 'string' ? value : '');
		this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value }, this.plugin.defaults);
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
		const parsed = parse_settings({ ...this.plugin.settings, sections: list }, this.plugin.defaults);
		if (parsed.sections.length !== list.length) return;
		this.plugin.settings = parsed;
		await this.plugin.save_settings();
	}

	/** Change the section list, save it and redraw the tab. */
	private async update_sections(change: (list: SectionDef[]) => void): Promise<void> {
		const list = this.plugin.settings.sections.map((s) => ({ ...s }));
		change(list);
		this.plugin.settings = parse_settings({ ...this.plugin.settings, sections: list }, this.plugin.defaults);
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

/** Row that announces a list, with its "+" button (instead of the list's own add control). */
function add_button(setting: Setting, desc: string, tooltip: string, add: () => void): void {
	setting.setDesc(desc);
	setting.addExtraButton((button) => button.setIcon('plus').setTooltip(tooltip).onClick(add));
}
