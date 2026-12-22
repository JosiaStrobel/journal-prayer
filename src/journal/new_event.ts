/** Create an event note: dialog with name and period, file in the event folder. */

import { type App, Modal, Notice, Setting, type TextComponent, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import { add_days, days_between, format_date, is_date } from '../shared/dates';
import { ensure_folder } from '../shared/vault';
import { unique_name } from '../prayer/note_name';
import { event_file_name, event_note_text } from './events';
import type { Journal } from './journal';

/** Input of the dialog: name, first day and optional last day. */
interface EventInput {
	name: string;
	start: string;
	end: string | null;
}

/** Dialog "New event": name, from, to (optional); shown at the top on mobile. */
class EventModal extends Modal {
	private name = '';
	private end = '';
	private submitted = false;

	constructor(
		app: App,
		private start: string,
		private readonly on_done: (input: EventInput) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(t('events.new_title'));
		new Setting(this.contentEl).setName(t('events.name')).addText((text) => {
			text.inputEl.addClass('journal-prayer-modal-input');
			text.onChange((value) => (this.name = value));
			window.setTimeout(() => text.inputEl.focus(), 0);
		});
		let end_text: TextComponent | null = null;
		const to = new Setting(this.contentEl).setName(t('events.to'));
		const show_length = (): void => {
			const days = is_date(this.start) && is_date(this.end) && this.end > this.start ? days_between(this.start, this.end) + 1 : 0;
			to.setDesc(days > 0 ? t('events.days', { n: days }) : t('events.to_desc'));
		};
		// −/+ move the end by one day, starting from the start; back at the start it is a one-day event again.
		const shift_end = (days: number): void => {
			if (!is_date(this.start)) return;
			const base = is_date(this.end) && this.end > this.start ? this.end : this.start;
			const end = add_days(base, days);
			this.end = end > this.start ? end : '';
			end_text?.setValue(this.end);
			show_length();
		};
		new Setting(this.contentEl).setName(t('events.from')).addText((text) => {
			text.inputEl.type = 'date';
			text.inputEl.addClass('journal-prayer-modal-input');
			text.setValue(this.start).onChange((value) => {
				this.start = value;
				show_length();
			});
		});
		this.contentEl.appendChild(to.settingEl);
		to.addButton((button) =>
			button
				.setIcon('minus')
				.setTooltip(t('events.end_earlier'))
				.onClick(() => shift_end(-1)),
		)
			.addText((text) => {
				end_text = text;
				text.inputEl.type = 'date';
				text.inputEl.addClass('journal-prayer-modal-input');
				text.onChange((value) => {
					this.end = value;
					show_length();
				});
			})
			.addButton((button) =>
				button
					.setIcon('plus')
					.setTooltip(t('events.end_later'))
					.onClick(() => shift_end(1)),
			);
		show_length();
		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText(t('events.create'))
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

	/** Hand over the input; keeps the dialog open with a message while it is incomplete. */
	private submit(): void {
		if (this.submitted) return;
		const error =
			this.name.trim() === ''
				? t('events.name_required')
				: !is_date(this.start)
					? t('date_modal.required')
					: this.end !== '' && (!is_date(this.end) || this.end < this.start)
						? t('events.end_before_start')
						: null;
		this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
		if (error) {
			this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: error });
			return;
		}
		this.submitted = true;
		this.close();
		this.on_done({ name: this.name.trim(), start: this.start, end: this.end === '' ? null : this.end });
	}
}

/**
 * Ask for a new event and create its note in the event folder, then open it in `leaf`.
 * "From" starts at `start` (e.g. the date of the open journal note), else today.
 */
export function ask_new_event(app: App, journal: Journal, leaf: () => WorkspaceLeaf, start: string | null = null): void {
	new EventModal(app, start ?? format_date(new Date()), (input) => void create_event(app, journal, input, leaf)).open();
}

/** Create the event note (unique file name in the folder) and open it. */
async function create_event(app: App, journal: Journal, input: EventInput, leaf: () => WorkspaceLeaf): Promise<void> {
	const folder = journal.event_folder;
	const file_name = unique_name(event_file_name(input.name), (name) => app.vault.getAbstractFileByPath(`${folder}/${name}.md`) !== null);
	try {
		await ensure_folder(app, folder);
		const file = await app.vault.create(`${folder}/${file_name}.md`, event_note_text(input.name, file_name, input.start, input.end));
		await leaf().openFile(file);
	} catch (error) {
		new Notice(t('events.create_failed'));
		console.error('journal-prayer: creating event note failed', error);
	}
}
