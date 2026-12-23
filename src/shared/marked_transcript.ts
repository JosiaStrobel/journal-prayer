/** Optional coupling to the plugin marked-transcript through its small versioned API (with fallback). */

import type { App, TFile } from 'obsidian';

/** API version this plugin understands. */
const API_VERSION = 1;

/** Part of marked-transcript' API (`plugin.api`, version 1) that is used here. */
export interface MarkedTranscriptApi {
	version: number;
	is_recording(): boolean;
	/**
	 * Start a recording whose reviewed text goes to `on_text`; stops a running one instead.
	 * `note_path` picks the audio folder by marked-transcript' folder rules (older builds ignore it).
	 */
	record(request: {
		on_text: (text: string, audio: TFile | null) => void | Promise<void>;
		note_path?: string;
	}): Promise<void>;
	/** Report start (true) and end (false) of recordings; returns the unsubscribe. Missing in early builds. */
	on_recording_change?: (listener: (recording: boolean) => void) => () => void;
}

/** Part of the internal plugin registry. */
interface PluginsApi {
	getPlugin?: (id: string) => unknown;
}

/** The API of marked-transcript if it is enabled and speaks version 1, else null. */
export function marked_transcript_api(app: App): MarkedTranscriptApi | null {
	// `app.plugins` is internal and not in the type definitions.
	const plugins = (app as App & { plugins?: PluginsApi }).plugins;
	const plugin = typeof plugins?.getPlugin === 'function' ? plugins.getPlugin('marked-transcript') : null;
	const api = (plugin as { api?: Partial<MarkedTranscriptApi> | null } | null)?.api;
	if (!api || api.version !== API_VERSION || typeof api.record !== 'function') return null;
	return api as MarkedTranscriptApi;
}

/** Link (not an embed) to a recording, following the user's link settings. */
export function audio_link(app: App, audio: TFile, source_path: string): string {
	return app.fileManager.generateMarkdownLink(audio, source_path).replace(/^!/, '');
}
