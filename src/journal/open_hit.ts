/**
 * Open a journal note at a search hit: in the editor the hit is selected and scrolled to the
 * middle, in reading view only scrolled to its line (pattern from moc-tree `open_text_hit`).
 */
import { MarkdownView, Platform, type WorkspaceLeaf } from 'obsidian';
import type { SectionDef } from '../settings';
import type { Journal } from './journal';
import type { Snippet } from './journal_search';
import { entry_hit_position } from './text_hit';

/** Open the entry of a date in `leaf` at the snippet's hit; without a hit at the top. */
export async function open_entry_hit(
	journal: Journal,
	defs: readonly SectionDef[],
	date: string,
	snippet: Snippet,
	leaf: WorkspaceLeaf,
): Promise<void> {
	const app = journal.app;
	const file = app.vault.getFileByPath(journal.path_of(date));
	if (!file) return journal.open_day(date, leaf);
	const hit = entry_hit_position(await app.vault.cachedRead(file), defs, snippet.part, snippet.terms);
	if (!hit) {
		await leaf.openFile(file, { active: true });
		return;
	}
	await leaf.openFile(file, { active: true, eState: { line: hit.from.line } });
	const view = leaf.view;
	if (!(view instanceof MarkdownView)) return;
	if (view.getMode() === 'preview') {
		view.previewMode.applyScroll(hit.from.line);
		return;
	}
	const editor = view.editor;
	// Focus shows the selection clearly; on mobile it would also open the keyboard.
	if (!Platform.isMobile) editor.focus();
	editor.setSelection(hit.from, hit.to);
	editor.scrollIntoView({ from: hit.from, to: hit.to }, true);
}
