import type { App } from 'obsidian';

/** Create a folder and its parents if missing. */
export async function ensure_folder(app: App, folder: string): Promise<void> {
	let current = '';
	for (const part of folder.split('/')) {
		if (part === '') continue;
		current = current ? `${current}/${part}` : part;
		if (!app.vault.getFolderByPath(current)) await app.vault.createFolder(current);
	}
}
