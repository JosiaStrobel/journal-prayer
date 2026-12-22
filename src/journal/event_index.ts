/** Index of the event notes: read from the metadata cache on demand, dropped when an event note changes. */

import { type App, type Component, debounce } from 'obsidian';
import type { PluginSettings } from '../settings';
import { affects_event_folder, collect_events, events_on, type JournalEvent } from './events';

/** Delay before listeners hear about changed event notes. */
const CHANGE_DELAY_MS = 300;

/** All events of the event folder; nothing is read before the first query. */
export class EventIndex {
	/** Cached events with the folder they were read from; null = read again on the next query. */
	private list: { folder: string; events: JournalEvent[] } | null = null;
	/** The metadata cache is complete only after the layout is ready; until then nothing is kept. */
	private ready = false;
	private readonly listeners = new Set<() => void>();
	private readonly notify = debounce(() => this.listeners.forEach((listener) => listener()), CHANGE_DELAY_MS, true);

	constructor(
		private readonly app: App,
		private readonly settings: () => PluginSettings,
	) {}

	/** Follow metadata and vault events: drop the list when an event note changes and tell the listeners. */
	attach(component: Component): void {
		const changed = (...paths: string[]): void => {
			const folder = this.settings().eventFolder;
			if (!paths.some((path) => affects_event_folder(folder, path))) return;
			this.list = null;
			if (this.listeners.size > 0) this.notify();
		};
		this.app.workspace.onLayoutReady(() => {
			this.ready = true;
			this.list = null;
			// `changed` also covers new notes (fires once their frontmatter is parsed).
			component.registerEvent(this.app.metadataCache.on('changed', (file) => changed(file.path)));
			component.registerEvent(this.app.metadataCache.on('deleted', (file) => changed(file.path)));
			component.registerEvent(this.app.vault.on('delete', (file) => changed(file.path)));
			component.registerEvent(this.app.vault.on('rename', (file, old_path) => changed(file.path, old_path)));
		});
		component.register(() => this.notify.cancel());
	}

	/** All events, sorted by start, name and path. */
	all(): readonly JournalEvent[] {
		const folder = this.settings().eventFolder;
		if (this.list?.folder === folder) return this.list.events;
		const events = collect_events(
			folder,
			this.app.vault.getMarkdownFiles().map((file) => file.path),
			(path) => this.frontmatter(path),
		);
		if (this.ready) this.list = { folder, events };
		return events;
	}

	/** Events containing `date` (overlaps allowed), sorted by start, name and path. */
	on(date: string): JournalEvent[] {
		return events_on(this.all(), date);
	}

	/** Call `listener` after event notes changed; returns a function that stops it. */
	on_change(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Frontmatter of a note from the metadata cache. */
	private frontmatter(path: string): Readonly<Record<string, unknown>> | undefined {
		const file = this.app.vault.getFileByPath(path);
		return file ? this.app.metadataCache.getFileCache(file)?.frontmatter : undefined;
	}
}
