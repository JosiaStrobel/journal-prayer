import { type App, normalizePath, Notice, type TFile } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { insert_list_item } from '../shared/frontmatter_lines';
import { ensure_folder } from '../shared/vault';
import { type NewPrayerInput, NewPrayerModal } from './new_prayer_modal';
import { note_title, type PersonFilter, person_link } from './note_suggest';
import { prayer_file_name, prayer_title, unique_name } from './note_name';
import { PRAYER_SCHEMA_VERSION, prayer_note_text } from './prayer_note';

/** MOC Tree's structure property of folder notes. */
const CHILDREN = 'children';

/** True if the file lies in the prayer folder. */
export function in_prayer_folder(settings: PluginSettings, file: TFile): boolean {
	return file.path.startsWith(`${normalizePath(settings.prayerFolder)}/`);
}

/** True if the file is a prayer note this plugin version can read. */
export function is_prayer_note(app: App, settings: PluginSettings, file: TFile): boolean {
	const schema: unknown = app.metadataCache.getFileCache(file)?.frontmatter?.['prayer-schema'];
	return in_prayer_folder(settings, file) && typeof schema === 'number' && schema <= PRAYER_SCHEMA_VERSION;
}

/** Person search of the settings: no prayer notes, notes with the person tag first. */
export function person_filter(settings: PluginSettings): PersonFilter {
	return { exclude: (file) => in_prayer_folder(settings, file), tag: settings.personTag };
}

/** True if the note is a MOC Tree folder note. */
export function is_folder_note(app: App, file: TFile): boolean {
	return app.metadataCache.getFileCache(file)?.frontmatter?.[CHILDREN] !== undefined;
}

/** Options of a new prayer note: preset person and list; `open` = open the note afterwards (default). */
export interface NewPrayerOptions {
	person?: TFile | null;
	list?: string | null;
	open?: boolean;
}

/** Ask for a new prayer note, create it and (unless `open` is false) open it. */
export function ask_new_prayer_note(app: App, settings: PluginSettings, options: NewPrayerOptions = {}): void {
	new NewPrayerModal(
		app,
		settings.prayerLists,
		options.person ?? null,
		person_filter(settings),
		(input) => void create_prayer_note(app, settings, input, options.open ?? true),
		options.list ?? null,
	).open();
}

/** Create a prayer note, add it to the MOC folder notes and open it if `open`. */
async function create_prayer_note(app: App, settings: PluginSettings, input: NewPrayerInput, open: boolean): Promise<void> {
	const folder = normalizePath(settings.prayerFolder);
	// Unique in the whole vault, so `[[prayer_anna]]` links stay unambiguous.
	const is_taken = (name: string): boolean =>
		app.metadataCache.getFirstLinkpathDest(name, '') !== null ||
		app.vault.getAbstractFileByPath(`${folder}/${name}.md`) !== null;
	const path = `${folder}/${unique_name(prayer_file_name(input.name), is_taken)}.md`;
	const subject = input.person ? person_link(app, input.person, path) : null;
	const title = prayer_title(settings.prayerTitle, input.name);
	const text = prayer_note_text({ title, subject, list: input.list, cycle: input.cycle });
	let file: TFile;
	try {
		await ensure_folder(app, folder);
		file = await app.vault.create(path, text);
	} catch (error) {
		new Notice(t('notice.prayer_create_failed'));
		console.error('journal-prayer: creating prayer note failed', error);
		return;
	}
	for (const target of moc_targets(app, settings, input.person)) await add_child(app, target, file);
	if (open) await app.workspace.getLeaf(false).openFile(file);
}

/** Folder notes that get the new prayer note: the person's (if a folder note) and the prayer MOC note. */
function moc_targets(app: App, settings: PluginSettings, person: TFile | null): TFile[] {
	const targets: TFile[] = [];
	if (person && is_folder_note(app, person)) targets.push(person);
	const moc = settings.prayerMocNote === '' ? null : app.vault.getFileByPath(normalizePath(settings.prayerMocNote));
	if (moc && moc !== person && is_folder_note(app, moc)) targets.push(moc);
	return targets;
}

/** Append `[[<file>]]` to a folder note's `children`, line by line; skip with a notice if unsafe. */
export async function add_child(app: App, target: TFile, file: TFile): Promise<void> {
	const link = `[[${file.basename}]]`;
	let skipped = false;
	try {
		const text = await app.vault.read(target);
		const next = insert_list_item(text, CHILDREN, link);
		if (next === text) return;
		if (next === null) skipped = true;
		else
			await app.vault.process(target, (current) => {
				const result = insert_list_item(current, CHILDREN, link);
				if (result === null) skipped = true;
				return result ?? current;
			});
	} catch (error) {
		skipped = true;
		console.error('journal-prayer: adding prayer note to folder note failed', error);
	}
	if (skipped) new Notice(t('notice.moc_skipped', { note: note_title(app, target) }));
}
