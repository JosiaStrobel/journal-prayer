import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';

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
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(this.options.title);
		const row = new Setting(this.contentEl).addText((text) => {
			text.setPlaceholder(this.options.placeholder).onChange((value) => (this.value = value));
			text.inputEl.addClass('journal-prayer-modal-input');
			window.setTimeout(() => text.inputEl.focus(), 0);
		});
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
		this.scope.register([], 'Enter', (event) => {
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
		const value = this.value.trim();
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
