import { type App, debounce, MarkdownView, normalizePath, Notice, TFile, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings, SectionDef } from '../settings';
import { journal_date, journal_path } from './journal_path';
import { apply_insert, missing_sections, new_note_text, plan_insert, remove_empty_section } from './sections';

/** View type of the day view shown while a date has no note yet. */
export const DAY_VIEW_TYPE = 'journal-prayer-day';

/** Journal notes in the vault: open, create, add sections, remove empty inserted headings. */
export class Journal {
	/** Sections inserted by the plugin per note path, removed again if left empty. */
	private readonly inserted = new Map<string, Set<string>>();

	constructor(
		private readonly app: App,
		private readonly settings: () => PluginSettings,
	) {}

	/** Configured sections. */
	get sections(): readonly SectionDef[] {
		return this.settings().sections;
	}

	/** Vault path of the note for a date. */
	path_of(date: string): string {
		return normalizePath(journal_path(this.settings().journalFolder, date));
	}

	/** True if the path is a journal note. */
	is_journal(path: string): boolean {
		return journal_date(this.settings().journalFolder, path) !== null;
	}

	/** Sections missing in a note's lines. */
	missing(lines: readonly string[]): SectionDef[] {
		return missing_sections(lines, this.sections);
	}

	/** Remember a heading the plugin inserted. */
	track(path: string, id: string): void {
		const ids = this.inserted.get(path) ?? new Set<string>();
		ids.add(id);
		this.inserted.set(path, ids);
	}

	/** Open the note of a date, or the day view if it does not exist yet. */
	async open_day(date: string, leaf: WorkspaceLeaf = this.app.workspace.getLeaf(false)): Promise<void> {
		const file = this.app.vault.getFileByPath(this.path_of(date));
		if (file) await leaf.openFile(file, { active: true });
		else await leaf.setViewState({ type: DAY_VIEW_TYPE, state: { date }, active: true });
	}

	/** Create the note of a date with one section, open it and put the cursor below the heading. */
	async create_with_section(date: string, id: string, leaf: WorkspaceLeaf): Promise<void> {
		const path = this.path_of(date);
		if (this.app.vault.getFileByPath(path)) return this.open_day(date, leaf);
		const plan = plan_insert(new_note_text().split('\n'), this.sections, id);
		if (!plan) return;
		let file: TFile;
		try {
			await this.ensure_folder(path.slice(0, path.lastIndexOf('/')));
			file = await this.app.vault.create(path, apply_insert(new_note_text(), plan));
		} catch (error) {
			new Notice(t('notice.create_failed'));
			console.error('journal-prayer: creating journal note failed', error);
			return;
		}
		this.track(path, id);
		await leaf.openFile(file, { active: true, state: { mode: 'source' } });
		if (leaf.view instanceof MarkdownView) {
			leaf.view.editor.setCursor(plan.cursor);
			leaf.view.editor.focus();
		}
	}

	/**
	 * Clean up notes that are no longer open, shortly after a file switch or closed tab;
	 * the delay lets Obsidian save the editor first. Cancel on unload.
	 */
	readonly schedule_clean_up = debounce(() => void this.clean_up_closed(), 1000, true);

	/** Remove empty inserted headings from notes that are not open in any tab. */
	private async clean_up_closed(): Promise<void> {
		const open = new Set<string>();
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView && leaf.view.file) open.add(leaf.view.file.path);
		});
		for (const path of [...this.inserted.keys()]) {
			if (!open.has(path)) await this.clean_up(path);
		}
	}

	/** Remove empty inserted headings of a note; trash it if only the plugin's frontmatter is left. */
	private async clean_up(path: string): Promise<void> {
		const ids = this.inserted.get(path);
		this.inserted.delete(path);
		const file = this.app.vault.getFileByPath(path);
		if (!ids || !file) return;
		const clean = (text: string): string => {
			let lines = text.split('\n');
			for (const id of ids) lines = remove_empty_section(lines, this.sections, id) ?? lines;
			return lines.join('\n');
		};
		try {
			const text = await this.app.vault.read(file);
			if (clean(text) === text) return;
			const result = await this.app.vault.process(file, clean);
			if (result === new_note_text()) await this.app.fileManager.trashFile(file);
		} catch (error) {
			console.error('journal-prayer: removing empty headings failed', error);
		}
	}

	/** Create a folder and its parents if missing. */
	private async ensure_folder(folder: string): Promise<void> {
		let current = '';
		for (const part of folder.split('/')) {
			current = current ? `${current}/${part}` : part;
			if (!this.app.vault.getFolderByPath(current)) await this.app.vault.createFolder(current);
		}
	}
}
