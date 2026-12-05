import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Date dialog with "Save" and "Remove"; `on_done` gets the date or null (removed), once. */
export class DateModal extends Modal {
	private value: string;
	private done = false;

	constructor(
		app: App,
		private readonly title: string,
		initial: string | null,
		private readonly on_done: (date: string | null) => void,
	) {
		super(app);
		this.value = initial ?? '';
	}

	onOpen(): void {
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(this.title);
		new Setting(this.contentEl)
			.addText((text) => {
				text.inputEl.type = 'date';
				text.setValue(this.value).onChange((value) => (this.value = value));
				text.inputEl.addClass('journal-prayer-modal-input');
			})
			.settingEl.addClass('journal-prayer-modal-wide');
		const buttons = new Setting(this.contentEl);
		if (this.value !== '') {
			buttons.addButton((button) =>
				button.setButtonText(t('prayer.request.deadline_remove')).onClick(() => this.finish(null)),
			);
		}
		buttons.addButton((button) =>
			button
				.setButtonText(t('prayer.request.deadline_save'))
				.setCta()
				.onClick(() => {
					if (DATE.test(this.value)) this.finish(this.value);
				}),
		);
	}

	onClose(): void {
		this.contentEl.empty();
	}

	/** Hand over the result and close. */
	private finish(date: string | null): void {
		if (this.done) return;
		this.done = true;
		this.close();
		this.on_done(date);
	}
}
