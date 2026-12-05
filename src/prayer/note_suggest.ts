import { AbstractInputSuggest, type App, type TFile } from 'obsidian';

/** Shown name of a note: `title` from the frontmatter, else the file name. */
export function note_title(app: App, file: TFile): string {
	const title: unknown = app.metadataCache.getFileCache(file)?.frontmatter?.title;
	return typeof title === 'string' && title.trim() !== '' ? title.trim() : file.basename;
}

/** Names a note can be found by: title, aliases and file name, in lower case. */
function search_names(app: App, file: TFile): string[] {
	const front: Record<string, unknown> | undefined = app.metadataCache.getFileCache(file)?.frontmatter;
	const aliases: unknown = front?.aliases;
	const list = Array.isArray(aliases) ? aliases : typeof aliases === 'string' ? [aliases] : [];
	const names = [note_title(app, file), file.basename, ...list.filter((a): a is string => typeof a === 'string')];
	return names.map((n) => n.toLowerCase());
}

const MAX_SUGGESTIONS = 20;

/** Notes whose title, aliases or file name contain the query (case ignored), at most `max`. */
export function find_notes(app: App, query: string, exclude: (file: TFile) => boolean, max = MAX_SUGGESTIONS): TFile[] {
	const q = query.trim().toLowerCase();
	if (q === '') return [];
	const result: TFile[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		if (exclude(file) || !search_names(app, file).some((n) => n.includes(q))) continue;
		result.push(file);
		if (result.length >= max) break;
	}
	return result;
}

/** Link text for a person note: `title` as display text when it differs from the file name. */
export function person_link(app: App, person: TFile, source_path: string): string {
	const title = note_title(app, person);
	return app.fileManager.generateMarkdownLink(person, source_path, undefined, title === person.basename ? undefined : title);
}

/** Suggestions of notes by title, aliases and file name for a text field. */
export class NoteSuggest extends AbstractInputSuggest<TFile> {
	constructor(
		app: App,
		input: HTMLInputElement,
		private readonly exclude: (file: TFile) => boolean,
		private readonly on_pick: (file: TFile) => void,
	) {
		super(app, input);
	}

	protected getSuggestions(query: string): TFile[] {
		return find_notes(this.app, query, this.exclude);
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
