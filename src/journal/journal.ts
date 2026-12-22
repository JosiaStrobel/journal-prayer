import { type App, type Component, debounce, MarkdownView, normalizePath, Notice, type TFile, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings, SectionDef } from '../settings';
import { ensure_folder } from '../shared/vault';
import { bible_reading_lines } from './bible_reading';
import { day_passages, day_reading_notes } from './bible_sources';
import { day_log_links, type DayLogLink, in_day_log_folder } from './day_logs';
import { adjacent_dates, journal_date, journal_path } from './journal_path';
import { format_date_as, short_date } from '../views/date_text';
import {
	append_to_section,
	apply_insert,
	missing_sections,
	new_note_text,
	plan_insert,
	remove_empty_section,
} from './sections';

/** Section id that receives the bible reading. */
export const BIBLE_SECTION = 'bible';

/** Section id that receives answered prayers. */
export const PRAYER_SECTION = 'prayer';

/** View type of the day view shown while a date has no note yet. */
export const DAY_VIEW_TYPE = 'journal-prayer-day';

/** Journal notes in the vault: open, create, add sections, remove empty inserted headings. */
export class Journal {
	/** Sections inserted by the plugin per note path, removed again if left empty. */
	private readonly inserted = new Map<string, Set<string>>();

	/** Ascending dates of the existing notes, built on demand for `folder`. */
	private entries: { folder: string; dates: string[] } | null = null;

	constructor(
		readonly app: App,
		private readonly settings: () => PluginSettings,
	) {}

	/** Drop the cached entry list whenever a journal note appears, disappears or is renamed. */
	attach(component: Component): void {
		const changed = (...paths: string[]): void => {
			if (paths.some((path) => this.is_journal(path))) this.entries = null;
		};
		component.registerEvent(this.app.vault.on('create', (file) => changed(file.path)));
		component.registerEvent(this.app.vault.on('delete', (file) => changed(file.path)));
		component.registerEvent(this.app.vault.on('rename', (file, old_path) => changed(file.path, old_path)));
	}

	/** Previous and next existing entry around a date (null if none). */
	neighbours(date: string): { prev: string | null; next: string | null } {
		const folder = this.settings().journalFolder;
		if (this.entries?.folder !== folder) {
			const dates = this.app.vault
				.getMarkdownFiles()
				.map((file) => this.date_of(file.path))
				.filter((d): d is string => d !== null)
				.sort();
			this.entries = { folder, dates };
		}
		return adjacent_dates(this.entries.dates, date);
	}

	/** Folder of the event notes. */
	get event_folder(): string {
		return normalizePath(this.settings().eventFolder);
	}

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
		return this.date_of(path) !== null;
	}

	/** Date of a journal note path, or null for other files. */
	date_of(path: string): string | null {
		return journal_date(this.settings().journalFolder, path);
	}

	/** Long title of a date (setting `titleFormat`), as shown above the journal note. */
	long_title(date: string): string {
		return format_date_as(date, this.settings().titleFormat);
	}

	/** Links to the existing log files of a date (linked day logs), in settings order. */
	day_logs(date: string): DayLogLink[] {
		return day_log_links(this.settings().linkedDayLogs, date, (path) => this.app.vault.getFileByPath(path) !== null);
	}

	/** True if `path` lies in the folder of a linked day log. */
	in_log_folder(path: string): boolean {
		return in_day_log_folder(this.settings().linkedDayLogs, path);
	}

	/** Open a log file (or any file) by path in `leaf`; does nothing if it is gone. */
	async open_path(path: string, leaf: WorkspaceLeaf): Promise<void> {
		const file = this.app.vault.getFileByPath(path);
		if (file) await leaf.openFile(file, { active: true });
	}

	/** The section for the bible reading, if configured. */
	get bible_section(): SectionDef | undefined {
		return this.sections.find((s) => s.id === BIBLE_SECTION);
	}

	/**
	 * Lines with the day's bible reading not yet in the note text; shows a notice and returns
	 * an empty list if there is nothing new.
	 */
	async bible_lines(date: string, path: string, note: string): Promise<string[]> {
		let lines: string[] = [];
		try {
			const passages = await day_passages(this.app, date);
			lines = bible_reading_lines(note, passages, day_reading_notes(this.app, date, path), t('bible.read_label'));
		} catch (error) {
			console.error('journal-prayer: reading the bible reading log failed', error);
		}
		if (lines.length === 0) new Notice(t('notice.no_new_reading', { date: short_date(date) }));
		return lines;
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
		const file = await this.create_note(path, apply_insert(new_note_text(), plan));
		if (!file) return;
		this.track(path, id);
		await leaf.openFile(file, { active: true, state: { mode: 'source' } });
		if (leaf.view instanceof MarkdownView) {
			leaf.view.editor.setCursor(plan.cursor);
			leaf.view.editor.focus();
		}
	}

	/** Create the note of a date with the day's bible reading and open it; no note if nothing was read. */
	async create_with_bible_reading(date: string, leaf: WorkspaceLeaf): Promise<void> {
		const path = this.path_of(date);
		if (this.app.vault.getFileByPath(path)) return this.open_day(date, leaf);
		const lines = await this.bible_lines(date, path, new_note_text());
		if (lines.length === 0) return;
		const file = await this.create_note(path, append_to_section(new_note_text(), this.sections, BIBLE_SECTION, lines));
		if (file) await leaf.openFile(file, { active: true, state: { mode: 'source' } });
	}

	/**
	 * Append lines to a section of the note of a date, creating section and note if needed.
	 * Does nothing if the section is not configured.
	 */
	async append_to_day(date: string, id: string, lines: readonly string[]): Promise<void> {
		if (!this.sections.some((s) => s.id === id) || lines.length === 0) return;
		const path = this.path_of(date);
		const file = this.app.vault.getFileByPath(path);
		if (!file) {
			await this.create_note(path, append_to_section(new_note_text(), this.sections, id, lines));
			return;
		}
		try {
			await this.app.vault.process(file, (text) => append_to_section(text, this.sections, id, lines));
		} catch (error) {
			new Notice(t('notice.journal_write_failed'));
			console.error('journal-prayer: appending to journal note failed', error);
		}
	}

	/** Create a note with its folders; null (with a notice) on failure. */
	private async create_note(path: string, text: string): Promise<TFile | null> {
		try {
			await ensure_folder(this.app, path.slice(0, path.lastIndexOf('/')));
			return await this.app.vault.create(path, text);
		} catch (error) {
			new Notice(t('notice.create_failed'));
			console.error('journal-prayer: creating journal note failed', error);
			return null;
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
}
