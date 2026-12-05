import { type App, SuggestModal, type TFile } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { note_title, prayer_name } from './note_suggest';
import { is_prayer_note } from './prayer_notes';
import type { RequestActions } from './request_actions';

/** Pick a prayer note (`first` on top, e.g. the active one), then ask for a new request in it. */
export function ask_add_request(app: App, settings: PluginSettings, actions: RequestActions, first: TFile | null): void {
	new PrayerNoteSuggestModal(app, settings, first, (file) => actions.ask_add(file)).open();
}

/** Names of a note to search: title, aliases, file name. */
function names(app: App, file: TFile): string[] {
	const aliases: unknown = app.metadataCache.getFileCache(file)?.frontmatter?.aliases;
	const list = Array.isArray(aliases) ? aliases : typeof aliases === 'string' ? [aliases] : [];
	return [note_title(app, file), file.basename, ...list.filter((a): a is string => typeof a === 'string')];
}

/** List of prayer notes by title; an empty query lists all. */
class PrayerNoteSuggestModal extends SuggestModal<TFile> {
	constructor(
		app: App,
		private readonly settings: PluginSettings,
		private readonly first: TFile | null,
		private readonly on_pick: (file: TFile) => void,
	) {
		super(app);
		this.containerEl.addClass('journal-prayer-top-modal');
		this.setPlaceholder(t('prayer.pick.placeholder'));
		this.emptyStateText = t('prayer.pick.empty');
	}

	getSuggestions(query: string): TFile[] {
		const q = query.trim().toLowerCase();
		return this.app.vault
			.getMarkdownFiles()
			.filter((f) => is_prayer_note(this.app, this.settings, f))
			.filter((f) => q === '' || names(this.app, f).some((n) => n.toLowerCase().includes(q)))
			.sort((a, b) => {
				if (a === this.first || b === this.first) return a === this.first ? -1 : 1;
				return note_title(this.app, a).localeCompare(note_title(this.app, b));
			});
	}

	renderSuggestion(file: TFile, el: HTMLElement): void {
		el.createDiv({ text: prayer_name(this.app, file) });
	}

	onChooseSuggestion(file: TFile): void {
		this.on_pick(file);
	}
}
