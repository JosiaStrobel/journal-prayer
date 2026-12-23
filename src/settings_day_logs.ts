import type { Setting, SettingDefinitionItem } from 'obsidian';
import { t } from './i18n';
import type { DayLogDef } from './journal/day_logs';
import type MainPlugin from './main';
import { parse_settings } from './settings';

/**
 * Settings of the linked day logs (label and folder per log), as a group with its own "+" and a
 * list below; `redraw` rebuilds the settings tab after adding, moving or deleting a log.
 */
export function day_log_definitions(plugin: MainPlugin, redraw: () => void): SettingDefinitionItem[] {
	/** Change the list, save it and redraw the tab. */
	const update_list = async (change: (list: DayLogDef[]) => void): Promise<void> => {
		const list = plugin.settings.linkedDayLogs.map((log) => ({ ...log }));
		change(list);
		plugin.settings = parse_settings({ ...plugin.settings, linkedDayLogs: list }, plugin.defaults);
		await plugin.save_settings();
		redraw();
	};

	/** Change one log; an empty or duplicate label is not stored. */
	const update_log = async (index: number, change: Partial<DayLogDef>): Promise<void> => {
		const list = plugin.settings.linkedDayLogs.map((log) => ({ ...log }));
		const log = list[index];
		if (!log) return;
		Object.assign(log, change);
		const parsed = parse_settings({ ...plugin.settings, linkedDayLogs: list }, plugin.defaults);
		if (parsed.linkedDayLogs.length !== list.length) return;
		plugin.settings = parsed;
		await plugin.save_settings();
	};

	/** One row: label and folder as text fields. */
	const render_log = (setting: Setting, index: number): void => {
		const log = plugin.settings.linkedDayLogs[index];
		if (!log) return;
		setting.addText((text) =>
			text
				.setPlaceholder(t('settings.day_logs.label_placeholder'))
				.setValue(log.label)
				.onChange(async (value) => {
					await update_log(index, { label: value });
					setting.setName(plugin.settings.linkedDayLogs[index]?.label ?? '');
				}),
		);
		setting.addText((text) =>
			text
				.setPlaceholder(t('settings.day_logs.folder_placeholder'))
				.setValue(log.folder)
				.onChange((value) => update_log(index, { folder: value })),
		);
	};

	/** Label for a new log that no other log uses. */
	const unused_label = (list: readonly DayLogDef[]): string => {
		const base = t('settings.day_logs.new_label');
		let label = base;
		for (let n = 2; list.some((log) => log.label === label); n++) label = `${base} ${n}`;
		return label;
	};

	return [
		{
			type: 'group',
			heading: t('settings.group.day_logs'),
			items: [
				{
					name: t('settings.day_logs.heading'),
					render: (setting: Setting) => {
						setting.setDesc(t('settings.day_logs.desc'));
						setting.addExtraButton((button) =>
							button
								.setIcon('plus')
								.setTooltip(t('settings.day_logs.add'))
								.onClick(() => void update_list((list) => list.push({ label: unused_label(list), folder: '' }))),
						);
					},
				},
			],
		},
		{
			type: 'list',
			emptyState: t('settings.day_logs.empty'),
			items: plugin.settings.linkedDayLogs.map((log, index) => ({
				name: log.label,
				render: (setting: Setting) => render_log(setting, index),
			})),
			onReorder: (from, to) => void update_list((list) => list.splice(to, 0, ...list.splice(from, 1))),
			onDelete: (index) => void update_list((list) => list.splice(index, 1)),
		},
	];
}
