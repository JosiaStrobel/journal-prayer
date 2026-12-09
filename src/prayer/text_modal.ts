import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';
import { from_bullets } from './list_text';
import { attach_list_editing } from './list_textarea';

/** Texts of a one-line input dialog. */
export interface TextModalOptions {
	title: string;
	/** Name of the input row; empty = none. */
	label: string;
	placeholder: string;
	button: string;
	/** Name of an optional date row (`YYYY-MM-DD` or null to `on_done`); omitted = no row. */
	date_label?: string;
	/** True if the input may be empty. */
	optional: boolean;
	/** Several lines: a text area, Enter = new line, Ctrl/Cmd+Enter = submit. */
	multiline?: boolean;
	/** Text the input starts with. */
	value?: string;
	/** With `multiline`: list editing (`• ` items, list buttons); the value comes back as Markdown. */
	lists?: boolean;
}

/** One-line input dialog, shown at the top on mobile; `on_done` runs once on submit. */
export class TextModal extends Modal {
	private value = '';
	private date = '';
	private submitted = false;

	constructor(
		app: App,
		private readonly options: TextModalOptions,
		private readonly on_done: (value: string, date: string | null) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.value = this.options.value ?? '';
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(this.options.title);
		const row = new Setting(this.contentEl);
		if (this.options.multiline === true) {
			row.addTextArea((area) => {
				area.setPlaceholder(this.options.placeholder).onChange((value) => (this.value = value));
				area.setValue(this.value);
				area.inputEl.rows = 3;
				area.inputEl.addClass('journal-prayer-modal-input');
				if (this.options.lists === true) attach_list_editing(area.inputEl);
				window.setTimeout(() => area.inputEl.focus(), 0);
			});
		} else {
			row.addText((text) => {
				text.setPlaceholder(this.options.placeholder).onChange((value) => (this.value = value));
				text.setValue(this.value);
				text.inputEl.addClass('journal-prayer-modal-input');
				window.setTimeout(() => text.inputEl.focus(), 0);
			});
		}
		if (this.options.label !== '') row.setName(this.options.label);
		else row.settingEl.addClass('journal-prayer-modal-wide');
		if (this.options.date_label !== undefined) {
			new Setting(this.contentEl).setName(this.options.date_label).addText((text) => {
				text.inputEl.type = 'date';
				text.onChange((value) => (this.date = value));
			});
		}
		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText(this.options.button)
				.setCta()
				.onClick(() => this.submit()),
		);
		this.scope.register(this.options.multiline === true ? ['Mod'] : [], 'Enter', (event) => {
			event.preventDefault();
			this.submit();
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}

	/** Hand over the input; keeps the dialog open if a required input is empty. */
	private submit(): void {
		if (this.submitted) return;
		const value = (this.options.lists === true ? from_bullets(this.value) : this.value).trim();
		if (value === '' && !this.options.optional) {
			this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
			this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: t('prayer.request.required') });
			return;
		}
		this.submitted = true;
		this.close();
		this.on_done(value, /^\d{4}-\d{2}-\d{2}$/.test(this.date) ? this.date : null);
	}
}
