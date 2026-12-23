/** Keeps `<aiFolder>/journal-prayer/format.md` up to date (pattern from Drum Notes and Ripe). */
import { type App, type Component, debounce, normalizePath } from 'obsidian';
import type { PluginSettings } from '../settings';
import { FORMAT_FILE_NAME, render_format } from './format';

/** Quiet time after the start or the last settings change before the file is rewritten, in ms. */
const WRITE_DELAY_MS = 5000;

/**
 * Writes the format file while the setting is on. The file may be shared via Git and is written
 * on every device, so it is compared with the file on disk and only written on a real change.
 */
export class FormatWriter {
	private readonly debounced = debounce(() => void this.write_if_enabled(), WRITE_DELAY_MS, true);

	/** Create the writer; settings are read on every write. */
	constructor(
		private readonly app: App,
		private readonly get_settings: () => PluginSettings,
	) {}

	/** Start after the layout is ready; pending writes are cancelled with the component. */
	attach(component: Component): void {
		component.register(() => this.debounced.cancel());
		this.app.workspace.onLayoutReady(() => this.schedule());
	}

	/** Request a delayed write (start or settings changed). */
	schedule(): void {
		this.debounced();
	}

	/** Write now regardless of the setting (command); returns the vault path. */
	async write(): Promise<string> {
		const settings = this.get_settings();
		const path = normalizePath(`${settings.aiFolder}/${FORMAT_FILE_NAME}`);
		const content = render_format(settings);
		// The vault index does not know dot folders, so go through the adapter.
		const adapter = this.app.vault.adapter;
		if ((await adapter.exists(path)) && (await adapter.read(path)) === content) return path;
		await this.ensure_folder(path.slice(0, path.lastIndexOf('/')));
		await adapter.write(path, content);
		return path;
	}

	/** Create a folder and its missing parents through the adapter. */
	private async ensure_folder(folder: string): Promise<void> {
		const adapter = this.app.vault.adapter;
		const segments = folder.split('/');
		for (let i = 1; i <= segments.length; i++) {
			const part = segments.slice(0, i).join('/');
			if (part !== '' && !(await adapter.exists(part))) await adapter.mkdir(part);
		}
	}

	/** Scheduled write; only while the setting is on. */
	private async write_if_enabled(): Promise<void> {
		if (!this.get_settings().aiFormatFile) return;
		try {
			await this.write();
		} catch (error) {
			console.error('Journal and Prayer: writing the AI format file failed', error);
		}
	}
}
