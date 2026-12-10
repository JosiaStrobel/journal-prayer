import { type App, Modal, Setting, type TFile } from 'obsidian';
import { t } from '../i18n';
import { format_cycle, parse_cycle } from './cycle';
import { note_title, type PersonFilter } from './note_suggest';
import { add_cycle_field, add_list_field, PersonField } from './prayer_fields';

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
	private readonly person: TFile | null;
	private person_field: PersonField | null = null;
	private list: string;
	private cycle: string;
	private submitted = false;

	/** `on_done` is called once on submit; `person_filter` decides the person suggestions. */
	constructor(
		app: App,
		private readonly lists: readonly string[],
		person: TFile | null,
		private readonly person_filter: PersonFilter,
		private readonly on_done: (input: NewPrayerInput) => void,
		list: string | null = null,
	) {
		super(app);
		this.person = person;
		this.name = person ? note_title(app, person) : '';
		this.list = list ?? lists[0] ?? '';
		this.cycle = '';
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

		this.person_field = new PersonField(
			this.app,
			this.contentEl,
			this.person_filter,
			this.person,
			this.person ? note_title(this.app, this.person) : '',
			(file) => {
				if (name_input && this.name.trim() === '') {
					this.name = note_title(this.app, file);
					name_input.value = this.name;
				}
			},
		);
		add_list_field(this.contentEl, this.lists, this.list, (value) => (this.list = value));
		add_cycle_field(this.contentEl, this.cycle, (value) => (this.cycle = value));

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
		const cycle = this.cycle.trim() === '' ? null : parse_cycle(this.cycle);
		if (this.cycle.trim() !== '' && !cycle) return this.show_error(t('prayer.new.cycle_invalid'));
		this.submitted = true;
		this.close();
		this.on_done({ name, person: this.person_field?.file ?? null, list: this.list, cycle: cycle ? format_cycle(cycle) : '' });
	}

	/** Show a validation message below the inputs. */
	private show_error(message: string): void {
		this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
		this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: message });
	}
}
