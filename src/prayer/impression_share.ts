/** Menu items to send an impression to someone (system share, WhatsApp, clipboard) and its audio. */

import { type App, type Menu, Notice, Platform, type TFile } from 'obsidian';
import { type MessageKey, t } from '../i18n';
import { add_menu_item } from '../views/menu_tooltips';
import type { Impression } from './impressions';
import { audio_mime, audio_targets, share_text } from './impression_text';

/** Link that opens WhatsApp with a prepared message (the contact is chosen there). */
const WHATSAPP_URL = 'https://wa.me/?text=';

/** Part of the internal app API (desktop and Android, Stand 1.15.1); each member optional. */
interface AppFileApi {
	/** Reveal a file in the system file manager. */
	showInFolder?: (path: string) => void;
	/** Open a file with the app the system uses for its type. */
	openWithDefaultApp?: (path: string) => void;
}

/** Part of the vault adapter: absolute path of a vault file (desktop and mobile adapters). */
interface FullPathAdapter {
	getFullPath?: (path: string) => string;
}

/**
 * Add "Share …" (only where the system share sheet exists), "WhatsApp", "Copy text"; with a linked
 * recording also "Share audio …" (where files can be shared), "Open audio in default app" (where
 * the internal API exists), on the desktop "Show audio in system explorer" and "Copy audio path"
 * (absolute), on mobile "Copy audio file name". The text items send only the text.
 */
export function add_share_items(menu: Menu, app: App, file: TFile, impression: Impression): void {
	const text = share_text(impression.text);
	menu.addSeparator();
	if (text !== '') {
		if (typeof navigator.share === 'function') {
			add_menu_item(menu, t('prayer.share.system'), 'share-2', 'blue', () => void share_system(text));
		}
		add_menu_item(menu, t('prayer.share.whatsapp'), 'message-circle', 'green', () => {
			window.open(WHATSAPP_URL + encodeURIComponent(text), '_blank');
		});
		add_menu_item(menu, t('prayer.share.copy'), 'copy', null, () => void copy_text(text));
	}
	const audio = first_audio(app, file, impression);
	if (!audio) return;
	const mime = audio_mime(audio.extension);
	if (mime && can_share_file(audio.name, mime)) {
		add_menu_item(menu, t('prayer.share.audio'), 'share-2', 'orange', () => void share_audio(app, audio, mime));
	}
	// Internal and not in the type definitions; without them there is no item.
	const api = app as App & AppFileApi;
	const open = api.openWithDefaultApp;
	if (typeof open === 'function') {
		add_menu_item(menu, t('prayer.share.open_audio'), 'external-link', null, () => run_internal(() => open.call(app, audio.path)));
	}
	// On Android `showInFolder` exists but does nothing.
	const show = api.showInFolder;
	if (Platform.isDesktopApp && typeof show === 'function') {
		add_menu_item(menu, t('prayer.share.show_audio'), 'folder-open', null, () => run_internal(() => show.call(app, audio.path)));
	}
	// Mobile file managers search by name, not by path.
	if (Platform.isMobile) {
		add_menu_item(menu, t('prayer.share.copy_audio_name'), 'clipboard-copy', null, () => void copy_text(audio.name, 'notice.name_copied'));
	} else {
		add_menu_item(menu, t('prayer.share.copy_audio_path'), 'clipboard-copy', null, () => void copy_text(full_path(app, audio), 'notice.path_copied'));
	}
}

/** Absolute path of a vault file if the adapter knows it, else the path in the vault. */
function full_path(app: App, file: TFile): string {
	const adapter = app.vault.adapter as typeof app.vault.adapter & FullPathAdapter;
	try {
		return typeof adapter.getFullPath === 'function' ? adapter.getFullPath(file.path) : file.path;
	} catch {
		return file.path;
	}
}

/** Run an internal API call; failures become a notice. */
function run_internal(call: () => void): void {
	try {
		call();
	} catch (error) {
		console.error('journal-prayer: opening the audio file failed', error);
		new Notice(t('notice.open_audio_failed'));
	}
}

/** First linked audio file of the impression that exists in the vault. */
function first_audio(app: App, file: TFile, impression: Impression): TFile | null {
	for (const target of audio_targets(impression.text)) {
		const audio = app.metadataCache.getFirstLinkpathDest(target, file.path);
		if (audio) return audio;
	}
	return null;
}

/** Open the system share sheet; cancelling is not an error. */
async function share_system(text: string): Promise<void> {
	try {
		await navigator.share({ text });
	} catch (error) {
		if (error instanceof DOMException && error.name === 'AbortError') return;
		console.error('journal-prayer: sharing failed', error);
		new Notice(t('notice.share_failed'));
	}
}

/** True if the system share sheet accepts a file of this type (checked with an empty file). */
function can_share_file(name: string, mime: string): boolean {
	if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
	try {
		return navigator.canShare({ files: [new File([], name, { type: mime })] });
	} catch {
		return false;
	}
}

/** Send the audio file through the system share sheet; cancelling is not an error. */
async function share_audio(app: App, audio: TFile, mime: string): Promise<void> {
	try {
		const data = await app.vault.readBinary(audio);
		await navigator.share({ files: [new File([data], audio.name, { type: mime })] });
	} catch (error) {
		if (error instanceof DOMException && error.name === 'AbortError') return;
		console.error('journal-prayer: sharing audio failed', error);
		new Notice(t('notice.share_failed'));
	}
}

/** Copy a text to the clipboard and confirm with the notice `done`. */
async function copy_text(text: string, done: MessageKey = 'notice.text_copied'): Promise<void> {
	try {
		await navigator.clipboard.writeText(text);
		new Notice(t(done));
	} catch (error) {
		console.error('journal-prayer: copying failed', error);
		new Notice(t('notice.copy_failed'));
	}
}
