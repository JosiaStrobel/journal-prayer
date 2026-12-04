import { type App, Modal, Setting, type TFile } from 'obsidian';
import { t } from '../i18n';
import { format_cycle, parse_cycle } from './cycle';
import { note_title, NoteSuggest } from './note_suggest';

/** Values entered in the new-prayer-note dialog. */
export interface NewPrayerInput {
	name: string;
	person: TFile | null;
	list: string;
	/** Cycle in written form. */
	cycle: string;
}

/** Dialog for a new prayer note: name, optional person, list and cycle. */
export class NewPrayerModal extends Modal {
	private name = '';
	private person: TFile | null;
	private list: string;
	private cycle: string;
	private submitted = false;

	/** `on_done` is called once on submit; `is_prayer_note` keeps prayer notes out of the person suggestions. */
	constructor(
		app: App,
		private readonly lists: readonly string[],
		default_cycle: string,
		person: TFile | null,
		private readonly is_prayer_note: (file: TFile) => boolean,
		private readonly on_done: (input: NewPrayerInput) => void,
	) {
		super(app);
		this.person = person;
		this.name = person ? note_title(app, person) : '';
		this.list = lists[0] ?? '';
		this.cycle = default_cycle;
	}

	onOpen(): void {
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(t('prayer.new.title'));
		let name_input: HTMLInputElement | undefined;

		new Setting(this.contentEl).setName(t('prayer.new.name')).addText((text) => {
			name_input = text.inputEl;
			text.setValue(this.name).onChange((value) => (this.name = value));
			window.setTimeout(() => text.inputEl.focus(), 0);
		});

		new Setting(this.contentEl)
			.setName(t('prayer.new.person'))
			.setDesc(t('prayer.new.person_desc'))
			.addSearch((search) => {
				search.setValue(this.person ? note_title(this.app, this.person) : '');
				search.onChange((value) => {
					// Typing after a pick drops the person unless the title still matches.
					if (this.person && value !== note_title(this.app, this.person)) this.person = null;
				});
				new NoteSuggest(this.app, search.inputEl, this.is_prayer_note, (file) => {
					this.person = file;
					if (name_input && this.name.trim() === '') {
						this.name = note_title(this.app, file);
						name_input.value = this.name;
					}
				});
			});

		if (this.lists.length > 0) {
			new Setting(this.contentEl).setName(t('prayer.new.list')).addDropdown((dropdown) => {
				for (const list of this.lists) dropdown.addOption(list, list);
				dropdown.setValue(this.list).onChange((value) => (this.list = value));
			});
		}

		new Setting(this.contentEl)
			.setName(t('prayer.new.cycle'))
			.setDesc(t('settings.prayer_cycle.desc'))
			.addText((text) => text.setValue(this.cycle).onChange((value) => (this.cycle = value)));

		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText(t('prayer.new.create'))
				.setCta()
				.onClick(() => this.submit()),
		);
		this.scope.register([], 'Enter', (event) => {
			event.preventDefault();
			this.submit();
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}

	/** Validate and hand over the input; keeps the dialog open on invalid input. */
	private submit(): void {
		if (this.submitted) return;
		const name = this.name.trim();
		if (name === '' || /[\r\n]/.test(name)) return this.show_error(t('prayer.new.name_required'));
		const cycle = parse_cycle(this.cycle);
		if (!cycle) return this.show_error(t('prayer.new.cycle_invalid'));
		this.submitted = true;
		this.close();
		this.on_done({ name, person: this.person, list: this.list, cycle: format_cycle(cycle) });
	}

	/** Show a validation message below the inputs. */
	private show_error(message: string): void {
		this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
		this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: message });
	}
}
