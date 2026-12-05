import { type App, Modal, Notice, Setting, type TFile } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { format_cycle, parse_cycle } from './cycle';
import { edit_prayer_note, type PrayerNoteChanges } from './note_edit';
import { person_link, prayer_name } from './note_suggest';
import { add_cycle_field, add_list_field, PersonField } from './prayer_fields';
import { add_child, is_folder_note, person_filter } from './prayer_notes';
import type { LinkedPerson } from './subjects';

/** Current properties of a prayer note as shown in the dialog. */
interface Current {
	title: string;
	list: string;
	/** Written cycle; empty = default cycle. */
	cycle: string;
	person: LinkedPerson | null;
	paused: boolean;
}

/** Ask for new properties of a prayer note and write the changed ones. */
export function ask_edit_prayer_note(app: App, settings: PluginSettings, file: TFile, person: LinkedPerson | null): void {
	const front: Record<string, unknown> | undefined = app.metadataCache.getFileCache(file)?.frontmatter;
	const text = (key: string): string => (typeof front?.[key] === 'string' ? front[key].trim() : '');
	const current: Current = {
		title: text('title'),
		list: text('prayer-list'),
		cycle: text('prayer-cycle'),
		person,
		paused: front?.['prayer-paused'] === true,
	};
	new EditPrayerModal(app, settings, file, current).open();
}

/** Dialog with title, person, list and cycle of a prayer note. */
class EditPrayerModal extends Modal {
	private title = '';
	private list = '';
	private cycle = '';
	private paused = false;
	private person_field: PersonField | null = null;
	private submitted = false;

	constructor(
		app: App,
		private readonly settings: PluginSettings,
		private readonly file: TFile,
		private readonly current: Current,
	) {
		super(app);
		this.title = current.title;
		this.list = current.list;
		this.cycle = current.cycle;
		this.paused = current.paused;
	}

	onOpen(): void {
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setTitle(t('prayer.edit.title', { name: prayer_name(this.app, this.file) }));
		new Setting(this.contentEl).setName(t('prayer.edit.note_title')).addText((text) =>
			text
				.setPlaceholder(this.file.basename)
				.setValue(this.title)
				.onChange((value) => (this.title = value)),
		);
		const person = this.current.person;
		this.person_field = new PersonField(this.app, this.contentEl, person_filter(this.settings), person?.target ?? null, person?.name ?? '');
		add_list_field(this.contentEl, this.settings.prayerLists, this.list, (value) => (this.list = value));
		add_cycle_field(this.contentEl, this.cycle, this.settings.prayerCycle, (value) => (this.cycle = value));
		new Setting(this.contentEl)
			.setName(t('prayer.edit.paused'))
			.setDesc(t('prayer.edit.paused_desc'))
			.addToggle((toggle) => toggle.setValue(this.paused).onChange((value) => (this.paused = value)));
		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText(t('prayer.edit.save'))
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

	/** Validate, collect the changed properties and write them; keeps the dialog open on invalid input. */
	private submit(): void {
		if (this.submitted) return;
		const changes: PrayerNoteChanges = {};
		const title = this.title.trim();
		if (title !== this.current.title) {
			if (title === '' || /[\r\n]/.test(title)) return this.show_error(t('prayer.edit.title_required'));
			changes.title = { old: this.current.title, next: title };
		}
		const field = this.person_field;
		let person: TFile | null = null;
		if (field && (field.text !== (this.current.person?.name ?? '') || field.file !== (this.current.person?.target ?? null))) {
			if (field.text.trim() === '') changes.subject = null;
			else if (field.file) {
				person = field.file;
				changes.subject = person_link(this.app, person, this.file.path);
			} else return this.show_error(t('prayer.edit.person_pick'));
		}
		if (this.list !== this.current.list) changes.list = this.list;
		if (this.cycle.trim() !== this.current.cycle) {
			const cycle = this.cycle.trim() === '' ? null : parse_cycle(this.cycle);
			if (this.cycle.trim() !== '' && !cycle) return this.show_error(t('prayer.new.cycle_invalid'));
			changes.cycle = cycle ? format_cycle(cycle) : '';
		}
		if (this.paused !== this.current.paused) changes.paused = this.paused;
		this.submitted = true;
		this.close();
		void write_prayer_note_changes(this.app, this.file, changes, person);
	}

	/** Show a validation message below the inputs. */
	private show_error(message: string): void {
		this.contentEl.querySelector('.journal-prayer-modal-error')?.remove();
		this.contentEl.createDiv({ cls: 'journal-prayer-modal-error', text: message });
	}
}

/** Write the changes line-wise; a newly linked person that is a folder note gets the prayer note. */
export async function write_prayer_note_changes(
	app: App,
	file: TFile,
	changes: PrayerNoteChanges,
	person: TFile | null = null,
): Promise<void> {
	let unsafe = false;
	try {
		const text = await app.vault.read(file);
		const next = edit_prayer_note(text, changes);
		if (next === null) unsafe = true;
		else if (next !== text)
			await app.vault.process(file, (current) => {
				const result = edit_prayer_note(current, changes);
				if (result === null) unsafe = true;
				return result ?? current;
			});
	} catch (error) {
		new Notice(t('notice.edit_failed'));
		console.error('journal-prayer: editing prayer note failed', error);
		return;
	}
	if (unsafe) {
		new Notice(t('notice.edit_unsafe'));
		return;
	}
	if (person && is_folder_note(app, person)) await add_child(app, person, file);
}
