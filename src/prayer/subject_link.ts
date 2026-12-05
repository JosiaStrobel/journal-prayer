import { type App, Notice, SuggestModal, type TFile } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { set_scalar } from '../shared/frontmatter_lines';
import { find_notes, note_title, type PersonFilter, person_link } from './note_suggest';
import { add_child, is_folder_note, person_filter } from './prayer_notes';

/** Frontmatter key of the link to the person's note. */
const SUBJECT_KEY = 'prayer-subject';

/** Pick a person note for a prayer note and link it. */
export function ask_link_person(app: App, settings: PluginSettings, file: TFile): void {
	new PersonSuggestModal(app, person_filter(settings), (person) => void link_person(app, file, person)).open();
}

/** List of person notes (tagged first, empty query = tagged only); picking one calls `on_pick`. */
class PersonSuggestModal extends SuggestModal<TFile> {
	constructor(
		app: App,
		private readonly filter: PersonFilter,
		private readonly on_pick: (file: TFile) => void,
	) {
		super(app);
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setPlaceholder(t('prayer.link.placeholder'));
		this.emptyStateText = t('prayer.link.empty');
	}

	getSuggestions(query: string): TFile[] {
		return find_notes(this.app, query, this.filter);
	}

	renderSuggestion(file: TFile, el: HTMLElement): void {
		el.createDiv({ text: note_title(this.app, file) });
		el.createDiv({ cls: 'journal-prayer-suggest-path', text: file.path });
	}

	onChooseSuggestion(file: TFile): void {
		this.on_pick(file);
	}
}

/** Set `prayer-subject` line-wise and add the prayer note to the person's folder note. */
async function link_person(app: App, file: TFile, person: TFile): Promise<void> {
	const link = person_link(app, person, file.path);
	let unsafe = false;
	try {
		const text = await app.vault.read(file);
		const next = set_scalar(text, SUBJECT_KEY, link);
		if (next === null) unsafe = true;
		else if (next !== text)
			await app.vault.process(file, (current) => {
				const result = set_scalar(current, SUBJECT_KEY, link);
				if (result === null) unsafe = true;
				return result ?? current;
			});
	} catch (error) {
		new Notice(t('notice.link_failed'));
		console.error('journal-prayer: linking person failed', error);
		return;
	}
	if (unsafe) {
		new Notice(t('notice.link_unsafe'));
		return;
	}
	if (is_folder_note(app, person)) await add_child(app, person, file);
	new Notice(t('notice.linked', { name: note_title(app, person) }));
}
