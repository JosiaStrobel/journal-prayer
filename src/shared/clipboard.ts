/** Copying texts, note names and note links to the clipboard. */

import { type App, Notice, type TFile } from 'obsidian';
import { type MessageKey, t } from '../i18n';
import { note_title } from '../prayer/note_suggest';

/** Copy a text to the clipboard and confirm with the notice `done`. */
export async function copy_text(text: string, done: MessageKey = 'notice.text_copied'): Promise<void> {
	try {
		await navigator.clipboard.writeText(text);
		new Notice(t(done));
	} catch (error) {
		console.error('journal-prayer: copying failed', error);
		new Notice(t('notice.copy_failed'));
	}
}

/** Copy the name of a note (`title`, else the file name), e.g. to find it with `@@` (MOC Tree). */
export async function copy_note_name(app: App, file: TFile): Promise<void> {
	await copy_text(note_title(app, file), 'notice.note_name_copied');
}

/** Copy a link to a note, as Obsidian writes it with the user's link settings (no source note). */
export async function copy_note_link(app: App, file: TFile): Promise<void> {
	await copy_text(app.fileManager.generateMarkdownLink(file, ''), 'notice.link_copied');
}
