/** Dialog to choose a date or a date range; shown at the top on mobile. */

import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';
import { is_date } from '../shared/dates';

/** Texts and limits of the date dialog. */
export interface DateModalOptions {
	title: string;
	button: string;
	/** Second, optional field "To"; empty = only the first date. */
	range: boolean;
	/** Initial values (`YYYY-MM-DD`). */
	from?: string;
	to?: string | null;
	/** Latest date that can be chosen (`YYYY-MM-DD`). */
	max?: string;
}

/** Date dialog: first field without label, second labelled "To"; `on_done` runs once on submit. */
export class DateModal extends Modal {
	private from: string;
	private to: string;
	private submitted = false;

	constructor(
		app: App,
		private readonly options: DateModalOptions,
		private readonly on_done: (from: string, to: string | null) => void,
		private readonly on_cancel: () => void = () => {},
	) {
		super(app);
		this.from = options.from ?? '';
		this.to = options.to ?? '';
	}

	onOpen(): void {
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(this.options.title);
		const first = new Setting(this.contentEl).addText((text) => {
			this.date_input(text.inputEl);
			text.setValue(this.from).onChange((value) => (this.from = value));
			window.setTimeout(() => text.inputEl.focus(), 0);
		});
		first.settingEl.addClass('journal-prayer-modal-wide');
		if (this.options.range) {
			new Setting(this.contentEl).setName(t('date_modal.to')).addText((text) => {
				this.date_input(text.inputEl);
				text.setValue(this.to).onChange((value) => (this.to = value));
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
		if (!this.submitted) this.on_cancel();
	}

	private date_input(el: HTMLInputElement): void {
		el.type = 'date';
		el.addClass('journal-prayer-modal-input');
		if (this.options.max) el.max = this.options.max;
	}

	/** Hand over the dates; keeps the dialog open without a valid first date. */
	private submit(): void {
		if (this.submitted) return;
		if (!is_date(this.from)) {
			this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
			this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: t('date_modal.required') });
			return;
		}
		this.submitted = true;
		this.close();
		this.on_done(this.from, this.options.range && is_date(this.to) ? this.to : null);
	}
}
