import { type App, Setting, type TFile } from 'obsidian';
import { t } from '../i18n';
import { note_title, NoteSuggest, type PersonFilter } from './note_suggest';

/** Cycles offered in the dropdown. */
const CYCLE_PRESETS = ['1d', '3d', '1w', '2w', '1m'] as const;

/** Dropdown value of the custom cycle. */
const CUSTOM = '\u0000custom';

/** Person field with suggestions; remembers the picked note and the typed text. */
export class PersonField {
	/** Picked note; null if none was picked or the text changed afterwards. */
	file: TFile | null;
	text: string;

	/** `on_pick` runs after a note is picked from the suggestions. */
	constructor(
		app: App,
		el: HTMLElement,
		filter: PersonFilter,
		file: TFile | null,
		text: string,
		on_pick: (file: TFile) => void = () => {},
	) {
		this.file = file;
		this.text = text;
		new Setting(el)
			.setName(t('prayer.new.person'))
			.setDesc(t('prayer.new.person_desc'))
			.addSearch((search) => {
				search.setValue(text);
				search.onChange((value) => {
					this.text = value;
					// Typing after a pick drops the person unless the title still matches.
					if (this.file && value !== note_title(app, this.file)) this.file = null;
				});
				new NoteSuggest(app, search.inputEl, filter, (picked) => {
					this.file = picked;
					this.text = note_title(app, picked);
					on_pick(picked);
				});
			});
	}
}

/** List dropdown: without list, the lists of the settings, and `current` if missing there. */
export function add_list_field(el: HTMLElement, lists: readonly string[], current: string, on_change: (list: string) => void): void {
	const options = lists.includes(current) || current === '' ? [...lists] : [...lists, current];
	new Setting(el).setName(t('prayer.new.list')).addDropdown((dropdown) => {
		dropdown.addOption('', t('prayer.view.no_list'));
		for (const list of options) dropdown.addOption(list, list);
		dropdown.setValue(current).onChange(on_change);
	});
}

/**
 * Cycle dropdown with presets and a text field for custom cycles (weekdays). With `default_cycle`,
 * the first option "Default (…)" gives an empty value. `on_change` gets the written cycle.
 */
export function add_cycle_field(
	el: HTMLElement,
	current: string,
	default_cycle: string | null,
	on_change: (cycle: string) => void,
): void {
	const presets: readonly string[] = CYCLE_PRESETS;
	const known = presets.includes(current) || (current === '' && default_cycle !== null);
	let custom_text = known ? '' : current;
	let custom_row: HTMLElement | null = null;
	new Setting(el)
		.setName(t('prayer.new.cycle'))
		.addDropdown((dropdown) => {
			if (default_cycle !== null) dropdown.addOption('', t('prayer.edit.cycle_default', { cycle: default_cycle }));
			for (const preset of presets) dropdown.addOption(preset, preset);
			dropdown.addOption(CUSTOM, t('prayer.edit.cycle_custom'));
			dropdown.setValue(known ? current : CUSTOM).onChange((value) => {
				custom_row?.toggleClass('journal-prayer-is-hidden', value !== CUSTOM);
				on_change(value === CUSTOM ? custom_text : value);
			});
		});
	const custom = new Setting(el).setDesc(t('settings.prayer_cycle.desc')).addText((text) =>
		text
			.setPlaceholder(t('prayer.edit.cycle_placeholder'))
			.setValue(custom_text)
			.onChange((value) => {
				custom_text = value;
				on_change(value);
			}),
	);
	custom_row = custom.settingEl;
	custom_row.toggleClass('journal-prayer-is-hidden', known);
}
