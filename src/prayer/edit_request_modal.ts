import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';
import { from_bullets, to_bullets } from './list_text';
import { attach_list_editing } from './list_textarea';
import type { RequestChanges } from './request_edit';
import type { PrayerRequest } from './requests';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Dialog to edit a request: text (several lines, list editing) and deadline; shown at the top on mobile. */
export class EditRequestModal extends Modal {
	private text: string;
	private deadline: string;
	/** Text as first shown, to hand over no text change if it stayed. */
	private readonly initial: string;
	private submitted = false;

	constructor(
		app: App,
		private readonly title: string,
		private readonly request: PrayerRequest,
		private readonly on_done: (changes: RequestChanges) => void,
	) {
		super(app);
		this.initial = to_bullets(request.text);
		this.text = this.initial;
		this.deadline = request.deadline ?? '';
	}

	onOpen(): void {
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(this.title);
		new Setting(this.contentEl)
			.setName(t('prayer.request.text_label'))
			.setClass('journal-prayer-modal-stacked')
			.addTextArea((area) => {
				area.setValue(this.text).onChange((value) => (this.text = value));
				area.inputEl.rows = Math.min(10, Math.max(3, this.text.split('\n').length + 1));
				area.inputEl.addClass('journal-prayer-modal-input');
				attach_list_editing(area.inputEl);
				window.setTimeout(() => {
					area.inputEl.focus();
					area.inputEl.setSelectionRange(this.text.length, this.text.length);
				}, 0);
			});
		new Setting(this.contentEl).setName(t('prayer.request.deadline_label')).addText((text) => {
			text.inputEl.type = 'date';
			text.setValue(this.deadline).onChange((value) => (this.deadline = value));
		});
		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText(t('prayer.request.edit_button'))
				.setCta()
				.onClick(() => this.submit()),
		);
		this.scope.register(['Mod'], 'Enter', (event) => {
			event.preventDefault();
			this.submit();
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}

	/** Hand over the changes; keeps the dialog open if the text is empty. */
	private submit(): void {
		if (this.submitted) return;
		if (this.text.trim() === '') {
			this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
			this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: t('prayer.request.required') });
			return;
		}
		this.submitted = true;
		this.close();
		const text = this.text === this.initial ? undefined : from_bullets(this.text);
		this.on_done({ text, deadline: DATE.test(this.deadline) ? this.deadline : null });
	}
}
