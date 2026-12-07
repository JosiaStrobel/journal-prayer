/** Cache of parsed journal entries, refreshed per file by modification time. */

import type { SectionDef } from '../settings';
import { type JournalEntry, parse_entry } from './entry';

/** A journal note as the cache needs it. */
export interface EntryFile {
	path: string;
	date: string;
	mtime: number;
}

/** Callbacks of a refresh: read a file, and optionally pause now and then to keep the UI responsive. */
export interface RefreshIo {
	read: (path: string) => Promise<string>;
	pause?: () => Promise<void>;
	/** Called for a file that could not be read; it is left out. */
	on_error?: (path: string, error: unknown) => void;
}

/** Files read between two pauses. */
const PAUSE_EVERY = 50;

/** Parsed entries by path; re-reads only files that are new or changed since the last refresh. */
export class EntryCache {
	private cache = new Map<string, { mtime: number; entry: JournalEntry }>();
	private defs_key = '';

	/**
	 * Bring the cache in line with `files` and return their entries, newest first.
	 * Changed section settings drop the whole cache, since they change how notes are split.
	 */
	async refresh(files: readonly EntryFile[], defs: readonly SectionDef[], io: RefreshIo): Promise<JournalEntry[]> {
		const key = JSON.stringify(defs.map((d) => [d.id, d.heading]));
		if (key !== this.defs_key) {
			this.cache.clear();
			this.defs_key = key;
		}
		const next = new Map<string, { mtime: number; entry: JournalEntry }>();
		let reads = 0;
		for (const file of files) {
			const cached = this.cache.get(file.path);
			if (cached && cached.mtime === file.mtime && cached.entry.date === file.date) {
				next.set(file.path, cached);
				continue;
			}
			if (io.pause && reads > 0 && reads % PAUSE_EVERY === 0) await io.pause();
			reads++;
			try {
				next.set(file.path, { mtime: file.mtime, entry: parse_entry(file.date, await io.read(file.path), defs) });
			} catch (error) {
				io.on_error?.(file.path, error);
			}
		}
		this.cache = next;
		return [...next.values()].map((c) => c.entry).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
	}

	/** Forget one file, so the next refresh reads it again. */
	forget(path: string): void {
		this.cache.delete(path);
	}

	/** Forget everything (free memory). */
	clear(): void {
		this.cache.clear();
	}
}
