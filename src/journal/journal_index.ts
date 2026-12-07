/** Index of all journal entries for the overview: built lazily, kept in memory, updated per file. */

import { type App, type Component, debounce, TAbstractFile, TFile } from 'obsidian';
import type { JournalEntry } from './entry';
import { EntryCache, type EntryFile } from './entry_cache';
import type { Journal } from './journal';

/** Delay before listeners hear about changed journal notes. */
const CHANGE_DELAY_MS = 1000;

/** Parsed journal entries; nothing is read before the first `entries()` call. */
export class JournalIndex {
	private readonly cache = new EntryCache();
	private running: Promise<JournalEntry[]> | null = null;
	private readonly listeners = new Set<() => void>();
	private readonly notify = debounce(() => this.listeners.forEach((listener) => listener()), CHANGE_DELAY_MS, true);

	constructor(
		private readonly app: App,
		private readonly journal: Journal,
	) {}

	/** Follow vault events: forget changed journal notes and tell the listeners (debounced). */
	attach(component: Component): void {
		const changed = (file: TAbstractFile, old_path?: string): void => {
			const paths = old_path === undefined ? [file.path] : [file.path, old_path];
			const journal_paths = paths.filter((path) => this.journal.is_journal(path));
			if (journal_paths.length === 0) return;
			journal_paths.forEach((path) => this.cache.forget(path));
			if (this.listeners.size > 0) this.notify();
		};
		this.app.workspace.onLayoutReady(() => {
			component.registerEvent(this.app.vault.on('create', (file) => changed(file)));
			component.registerEvent(this.app.vault.on('modify', (file) => changed(file)));
			component.registerEvent(this.app.vault.on('delete', (file) => changed(file)));
			component.registerEvent(this.app.vault.on('rename', (file, old_path) => changed(file, old_path)));
		});
		component.register(() => this.notify.cancel());
	}

	/** All entries, newest first; reads only notes that are new or changed since the last call. */
	entries(): Promise<JournalEntry[]> {
		this.running ??= this.refresh().finally(() => (this.running = null));
		return this.running;
	}

	/** Call `listener` after journal notes changed; returns a function that stops it. */
	on_change(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Read the journal notes once the layout is ready. */
	private async refresh(): Promise<JournalEntry[]> {
		await new Promise<void>((resolve) => this.app.workspace.onLayoutReady(resolve));
		const files: EntryFile[] = [];
		for (const file of this.app.vault.getMarkdownFiles()) {
			const date = this.journal.date_of(file.path);
			if (date !== null) files.push({ path: file.path, date, mtime: file.stat.mtime });
		}
		return this.cache.refresh(files, this.journal.sections, {
			read: (path) => this.read(path),
			pause: () => new Promise((resolve) => window.setTimeout(resolve, 0)),
			on_error: (path, error) => console.error(`journal-prayer: reading ${path} for the journal index failed`, error),
		});
	}

	/** Text of a note from Obsidian's cache. */
	private async read(path: string): Promise<string> {
		const file = this.app.vault.getAbstractFileByPath(path);
		if (!(file instanceof TFile)) throw new Error('not a file');
		return this.app.vault.cachedRead(file);
	}
}
