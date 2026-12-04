import { type App, normalizePath, type TFile } from 'obsidian';
import { t } from '../i18n';
import { READING_LOG_SCHEMA_VERSION, readings_on, type ReadingNoteLink } from './bible_reading';

/** Frontmatter property of a bible-annotating reading log. */
const LOG_SCHEMA = 'reading-log-schema';
/** Frontmatter property of a bible-annotating reading plan. */
const PLAN_SCHEMA = 'reading-plan-schema';
/** Day-note folder of plans created before plans had their own folder: `Tage/<plan>`. */
const OLD_DAYS_FOLDER = 'Tage';

/** Markdown files whose frontmatter has the property, sorted by path. */
function files_with(app: App, property: string): { file: TFile; value: unknown; title: unknown }[] {
	const result = [];
	for (const file of app.vault.getMarkdownFiles()) {
		const front: Record<string, unknown> | undefined = app.metadataCache.getFileCache(file)?.frontmatter;
		if (front && property in front) result.push({ file, value: front[property], title: front.title });
	}
	return result.sort((a, b) => a.file.path.localeCompare(b.file.path));
}

/** Passages read on a date according to all readable reading logs (one per device). */
export async function day_passages(app: App, date: string): Promise<string[]> {
	const passages: string[] = [];
	for (const { file, value } of files_with(app, LOG_SCHEMA)) {
		if (typeof value === 'number' && value > READING_LOG_SCHEMA_VERSION) continue;
		passages.push(...readings_on(await app.vault.cachedRead(file), date));
	}
	return passages;
}

/**
 * Links to the reading plans' notes of a date: `<date>.md` in a plan's own folder (named like the
 * plan note), else in `Tage/<plan>` next to the plan note. Links are relative to `source_path`.
 */
export function day_reading_notes(app: App, date: string, source_path: string): ReadingNoteLink[] {
	const result: ReadingNoteLink[] = [];
	for (const { file, title } of files_with(app, PLAN_SCHEMA)) {
		const parent = file.parent?.path ?? '';
		const own = file.parent?.name === file.basename;
		const folder = own ? parent : `${parent}/${OLD_DAYS_FOLDER}/${file.basename}`;
		const note = app.vault.getFileByPath(normalizePath(`${folder}/${date}.md`));
		if (!note) continue;
		const plan = typeof title === 'string' && title.trim() !== '' ? title.trim() : file.basename;
		const alias = t('bible.note_alias', { plan });
		result.push({ path: note.path, link: app.fileManager.generateMarkdownLink(note, source_path, '', alias) });
	}
	return result;
}
