import { type App, type Component, MarkdownView } from 'obsidian';
import type { PluginSettings } from '../settings';
import { format_date_as } from '../views/date_text';
import type { Journal } from './journal';

/** Class on the container of markdown views showing a journal note with hidden properties. */
const HIDE_PROPERTIES_CLASS = 'journal-prayer-hide-properties';
/** Own title element, placed right after Obsidian's inline title. */
const TITLE_CLASS = 'journal-prayer-title';
/** Class that hides Obsidian's inline title while the own title is shown. */
const INLINE_HIDDEN_CLASS = 'journal-prayer-inline-title-hidden';

/**
 * Display of journal notes in markdown views: marks their containers with CSS classes, so
 * styles.css can hide the properties in Live Preview and Reading view (Source mode keeps the YAML),
 * and shows a long date title in place of the inline title (file name unchanged).
 */
export class JournalNoteDisplay {
	constructor(
		private readonly app: App,
		private readonly journal: Journal,
		private readonly settings: () => PluginSettings,
	) {}

	/** Update the views on file and layout changes; remove all marks when the component unloads. */
	attach(component: Component): void {
		const update = (): void => this.update();
		component.registerEvent(this.app.workspace.on('file-open', update));
		component.registerEvent(this.app.workspace.on('layout-change', update));
		component.registerEvent(this.app.vault.on('rename', update));
		this.app.workspace.onLayoutReady(update);
		component.register(() =>
			this.each_view((view) => {
				view.containerEl.removeClass(HIDE_PROPERTIES_CLASS);
				for (const inline of inline_titles(view)) show_title(inline, null);
			}),
		);
	}

	/** Set or remove the marks and titles of every open markdown view (also after settings changes). */
	update(): void {
		const settings = this.settings();
		this.each_view((view) => {
			const date = view.file ? this.journal.date_of(view.file.path) : null;
			view.containerEl.toggleClass(HIDE_PROPERTIES_CLASS, settings.hideJournalProperties && date !== null);
			const title = date ? format_date_as(date, settings.titleFormat) : null;
			for (const inline of inline_titles(view)) show_title(inline, title);
		});
	}

	/** Call `fn` for every open markdown view. */
	private each_view(fn: (view: MarkdownView) => void): void {
		for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView) fn(leaf.view);
		}
	}
}

/** Obsidian's inline titles of a view (Live Preview and Reading view each have one); internal DOM. */
function inline_titles(view: MarkdownView): HTMLElement[] {
	return view.containerEl.findAll(`.inline-title:not(.${TITLE_CLASS})`);
}

/**
 * Show `title` instead of an inline title, or restore the inline title for null. The own element
 * also carries `inline-title`, so it looks the same and hides with Obsidian's "Show inline title".
 */
function show_title(inline: HTMLElement, title: string | null): void {
	const next = inline.nextElementSibling;
	let own = next instanceof HTMLElement && next.hasClass(TITLE_CLASS) ? next : null;
	inline.toggleClass(INLINE_HIDDEN_CLASS, title !== null);
	if (title === null) {
		own?.remove();
		return;
	}
	if (!own) {
		own = createDiv({ cls: ['inline-title', TITLE_CLASS] });
		inline.insertAdjacentElement('afterend', own);
	}
	if (own.getText() !== title) own.setText(title);
}
