import { AbstractInputSuggest, type App, getAllTags, type TFile } from 'obsidian';
import { LANGUAGES } from '../i18n';
import { strip_title_prefix } from './note_name';
import { search_notes, type SearchCandidate } from './note_search';

/** Shown name of a note: `title` from the frontmatter, else the file name. */
export function note_title(app: App, file: TFile): string {
	const title: unknown = app.metadataCache.getFileCache(file)?.frontmatter?.title;
	return typeof title === 'string' && title.trim() !== '' ? title.trim() : file.basename;
}

/** Title prefixes of new prayer notes in all UI languages (`Gebet: `, `Prayer: `). */
const PRAYER_PREFIXES = Object.values(LANGUAGES).map((m) => m['prayer.note_title'].split('{name}')[0] ?? '');

/** Shown name of a prayer note in menus and the overview: title without `Gebet: ` and alike. */
export function prayer_name(app: App, file: TFile): string {
	return strip_title_prefix(note_title(app, file), PRAYER_PREFIXES);
}

/** Which notes the person search offers: `exclude` drops notes, `tag` (without `#`) ranks first. */
export interface PersonFilter {
	exclude: (file: TFile) => boolean;
	tag: string;
}

/** A note with its names (title, aliases, file name) and tags for the search. */
function candidate(app: App, file: TFile): SearchCandidate<TFile> {
	const cache = app.metadataCache.getFileCache(file);
	const aliases: unknown = cache?.frontmatter?.aliases;
	const list = Array.isArray(aliases) ? aliases : typeof aliases === 'string' ? [aliases] : [];
	const title = note_title(app, file);
	const names = [title, file.basename, ...list.filter((a): a is string => typeof a === 'string')];
	return { item: file, title, names, tags: cache ? (getAllTags(cache) ?? []) : [] };
}

const MAX_SUGGESTIONS = 50;

/** Person notes for a query, tagged ones first; an empty query lists the tagged notes. */
export function find_notes(app: App, query: string, filter: PersonFilter): TFile[] {
	const files = app.vault.getMarkdownFiles().filter((f) => !filter.exclude(f));
	return search_notes(files.map((f) => candidate(app, f)), query, filter.tag, MAX_SUGGESTIONS);
}

/** Link text for a person note: `title` as display text when it differs from the file name. */
export function person_link(app: App, person: TFile, source_path: string): string {
	const title = note_title(app, person);
	return app.fileManager.generateMarkdownLink(person, source_path, undefined, title === person.basename ? undefined : title);
}

/** Suggestions of person notes by title, aliases and file name for a text field. */
export class NoteSuggest extends AbstractInputSuggest<TFile> {
	constructor(
		app: App,
		input: HTMLInputElement,
		private readonly filter: PersonFilter,
		private readonly on_pick: (file: TFile) => void,
	) {
		super(app, input);
	}

	protected getSuggestions(query: string): TFile[] {
		return find_notes(this.app, query, this.filter);
	}

	renderSuggestion(file: TFile, el: HTMLElement): void {
		el.createDiv({ text: note_title(this.app, file) });
		el.createDiv({ cls: 'journal-prayer-suggest-path', text: file.path });
	}

	selectSuggestion(file: TFile): void {
		this.setValue(note_title(this.app, file));
		this.on_pick(file);
		this.close();
	}
}
