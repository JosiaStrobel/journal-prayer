import { type App, type Component, MarkdownView } from 'obsidian';
import { NOTE_STYLES, type NoteStyle, type PluginSettings } from '../settings';
import { format_date_as } from '../views/date_text';
import { DAY_VIEW_TYPE, type Journal } from './journal';
import { JOURNAL_VIEW_TYPE } from './journal_view';

/** Class on the container of every markdown view showing a journal note (also for own CSS snippets). */
const NOTE_CLASS = 'journal-prayer-note';
/** Prefix of the class for the chosen note style, e.g. `journal-prayer-style-parchment`. */
const STYLE_CLASS_PREFIX = 'journal-prayer-style-';
/** Class on the container of markdown views showing a journal note with hidden properties. */
const HIDE_PROPERTIES_CLASS = 'journal-prayer-hide-properties';
/** Own title element, placed right after Obsidian's inline title. */
const TITLE_CLASS = 'journal-prayer-title';
/** Class that hides Obsidian's inline title while the own title is shown. */
const INLINE_HIDDEN_CLASS = 'journal-prayer-inline-title-hidden';

/**
 * Display of journal notes in markdown views: marks their containers with CSS classes, so
 * styles.css can apply the chosen note style and hide the properties in Live Preview and Reading view (Source mode keeps the YAML),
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
				view.containerEl.removeClass(NOTE_CLASS, HIDE_PROPERTIES_CLASS, ...style_classes());
				for (const inline of inline_titles(view)) show_title(inline, null);
			}),
		);
		component.register(() => {
			for (const el of this.journal_view_containers()) el.removeClass(...style_classes());
		});
	}

	/** Set or remove the marks and titles of every open markdown view (also after settings changes). */
	update(): void {
		const settings = this.settings();
		this.each_view((view) => {
			const date = view.file ? this.journal.date_of(view.file.path) : null;
			const el = view.containerEl;
			el.toggleClass(NOTE_CLASS, date !== null);
			el.toggleClass(HIDE_PROPERTIES_CLASS, settings.hideJournalProperties && date !== null);
			set_style(el, date !== null ? settings.journalNoteStyle : 'default');
			const title = date ? format_date_as(date, settings.titleFormat) : null;
			for (const inline of inline_titles(view)) show_title(inline, title);
		});
		for (const el of this.journal_view_containers()) set_style(el, settings.journalNoteStyle);
	}

	/** Containers of the plugin's own journal views (overview, day view), styled like the notes. */
	private journal_view_containers(): HTMLElement[] {
		return [JOURNAL_VIEW_TYPE, DAY_VIEW_TYPE].flatMap((type) =>
			this.app.workspace.getLeavesOfType(type).map((leaf) => leaf.view.containerEl),
		);
	}

	/** Call `fn` for every open markdown view. */
	private each_view(fn: (view: MarkdownView) => void): void {
		for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView) fn(leaf.view);
		}
	}
}

/** Put the class of `style` on `el` and remove the others; `default` has no class. */
function set_style(el: HTMLElement, style: NoteStyle): void {
	for (const s of NOTE_STYLES) if (s !== 'default') el.toggleClass(STYLE_CLASS_PREFIX + s, s === style);
}

/** All style classes, for cleanup. */
function style_classes(): string[] {
	return NOTE_STYLES.map((style) => STYLE_CLASS_PREFIX + style);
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
