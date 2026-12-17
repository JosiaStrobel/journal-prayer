import { type App, type Component, Keymap, MarkdownView, TFile, Vault, setIcon } from 'obsidian';
import { t } from '../i18n';
import { NOTE_STYLES, type NoteStyle, type PluginSettings } from '../settings';
import { format_date_as, render_short_date, short_date_no_year } from '../views/date_text';
import { journal_icon } from '../views/icons';
import { day_log_links, day_log_of, in_day_log_folder, log_dates, type DayLogFile } from './day_logs';
import { DAY_VIEW_TYPE, type Journal } from './journal';
import { adjacent_dates, journal_path } from './journal_path';
import { JOURNAL_VIEW_TYPE } from './journal_view';

/** Class on the container of every markdown view showing a journal note (also for own CSS snippets). */
const NOTE_CLASS = 'journal-prayer-note';
/** Prefix of the class for the chosen note style, e.g. `journal-prayer-style-parchment`. */
const STYLE_CLASS_PREFIX = 'journal-prayer-style-';
/** Class on the container of markdown views showing a journal note with hidden properties. */
const HIDE_PROPERTIES_CLASS = 'journal-prayer-hide-properties';
/** Own title element, placed right after Obsidian's inline title. */
const TITLE_CLASS = 'journal-prayer-title';
/** Line with links to the linked day logs (or in a log file: to its neighbours and the journal note), after the own title. */
const LOGS_CLASS = 'journal-prayer-day-logs';
/** Class that hides Obsidian's inline title while the own title is shown. */
const INLINE_HIDDEN_CLASS = 'journal-prayer-inline-title-hidden';

/**
 * Display of journal notes in markdown views: marks their containers with CSS classes, so
 * styles.css can apply the chosen note style and hide the properties in Live Preview and Reading view (Source mode keeps the YAML),
 * shows a long date title in place of the inline title (file name unchanged) and below it links to
 * the linked day logs of that date. Day files of a linked log get a line to the previous and next
 * file of that log and to the journal note of the day.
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
		// A log file or journal note linked from an open note may appear or vanish (sync, worklog script).
		const on_log_change = (file: { path: string }): void => {
			if (in_day_log_folder(this.settings().linkedDayLogs, file.path) || this.journal.date_of(file.path) !== null) update();
		};
		this.app.workspace.onLayoutReady(() => {
			component.registerEvent(this.app.vault.on('create', on_log_change));
			component.registerEvent(this.app.vault.on('delete', on_log_change));
		});
		this.app.workspace.onLayoutReady(update);
		component.register(() =>
			this.each_view((view) => {
				view.containerEl.removeClass(NOTE_CLASS, HIDE_PROPERTIES_CLASS, ...style_classes());
				for (const inline of inline_titles(view)) {
					show_title(inline, null);
					show_links(inline, [], () => undefined);
				}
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
			const exists = (path: string): boolean => this.app.vault.getFileByPath(path) !== null;
			const log = date || !view.file ? null : day_log_of(settings.linkedDayLogs, view.file.path);
			const links: LineLink[] = date
				? day_log_links(settings.linkedDayLogs, date, exists).map((link) => ({ text: link.label, path: link.path }))
				: log
					? this.log_nav(log, settings.journalFolder, exists)
					: [];
			const source = view.file?.path ?? '';
			const open = (path: string, event: MouseEvent): void =>
				void this.app.workspace.openLinkText(path, source, Keymap.isModEvent(event));
			for (const inline of inline_titles(view)) {
				show_title(inline, title);
				show_links(inline, links, open, log !== null && !date);
			}
		});
		for (const el of this.journal_view_containers()) set_style(el, settings.journalNoteStyle);
	}

	/** Links of a log's day file: previous file of the log, journal note of the day, next file. */
	private log_nav(file: DayLogFile, journal_folder: string, exists: (path: string) => boolean): LineLink[] {
		const paths: string[] = [];
		const root = this.app.vault.getFolderByPath(file.log.folder);
		if (root) Vault.recurseChildren(root, (child) => {
			if (child instanceof TFile) paths.push(child.path);
		});
		const { prev, next } = adjacent_dates(log_dates(file.log.folder, paths), file.date);
		const journal = journal_path(journal_folder, file.date);
		// Always three slots, so the links keep their places (missing ones are invisible placeholders).
		return [
			prev
				? { text: short_date_no_year(prev), path: journal_path(file.log.folder, prev), aria: t('day_logs.prev'), arrow: 'prev' }
				: { text: '', path: '', placeholder: true },
			// Middle: weekday of this log with the journal icon; a link only if the journal note exists.
			{
				text: '',
				weekday: file.date,
				path: journal,
				icon: journal_icon(),
				aria: t('day_logs.journal'),
				disabled: !exists(journal),
			},
			next
				? { text: short_date_no_year(next), path: journal_path(file.log.folder, next), aria: t('day_logs.next'), arrow: 'next' }
				: { text: '', path: '', placeholder: true },
		];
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

/** One link of the line below the title. */
interface LineLink {
	text: string;
	path: string;
	aria?: string;
	/** Arrow before (prev) or after (next) the text; on phones only the arrow is shown (CSS). */
	arrow?: 'prev' | 'next';
	/** Date whose full weekday is shown in place of the text, as wide as the widest weekday name. */
	weekday?: string;
	/** Icon before the text. */
	icon?: string;
	/** Shown faint and not clickable (keeps its place, e.g. a missing journal note). */
	disabled?: boolean;
	/** Invisible stand-in that only keeps the place of a missing link. */
	placeholder?: boolean;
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
 * The own element with class `cls` among the siblings of `inline`, or null; extra copies are removed.
 * Obsidian may insert elements (e.g. properties) after the inline title when switching files, so
 * the own element is not always the next sibling; looking only there created duplicate titles.
 */
function own_sibling(inline: HTMLElement, cls: string): HTMLElement | null {
	const parent = inline.parentElement;
	if (!parent) return null;
	const [first, ...extra] = Array.from(parent.children).filter(
		(el): el is HTMLElement => el.instanceOf(HTMLElement) && el.hasClass(cls),
	);
	for (const el of extra) el.remove();
	return first ?? null;
}

/** Make sure `el` comes right after `before`. */
function place_after(before: HTMLElement, el: HTMLElement): void {
	if (before.nextElementSibling !== el) before.insertAdjacentElement('afterend', el);
}

/**
 * Show `title` instead of an inline title, or restore the inline title for null. The own element
 * also carries `inline-title`, so it looks the same and hides with Obsidian's "Show inline title".
 */
function show_title(inline: HTMLElement, title: string | null): void {
	let own = own_sibling(inline, TITLE_CLASS);
	inline.toggleClass(INLINE_HIDDEN_CLASS, title !== null);
	if (title === null) {
		own?.remove();
		return;
	}
	if (!own) own = createDiv({ cls: ['inline-title', TITLE_CLASS] });
	place_after(inline, own);
	if (own.getText() !== title) own.setText(title);
}

/** Show `links` in a line after the own title (or the inline title); none removes the line. */
function show_links(
	inline: HTMLElement,
	links: readonly LineLink[],
	open: (path: string, event: MouseEvent) => void,
	nav = false,
): void {
	let line = own_sibling(inline, LOGS_CLASS);
	if (links.length === 0) {
		line?.remove();
		return;
	}
	if (!line) line = createDiv({ cls: LOGS_CLASS, attr: { 'aria-label': t('day_logs.aria') } });
	place_after(own_sibling(inline, TITLE_CLASS) ?? inline, line);
	line.toggleClass('is-log-nav', nav);
	const key = links
		.map((link) => [link.placeholder, link.disabled, link.arrow, link.icon, link.weekday, link.text, link.path].join('|'))
		.join('\n');
	if (line.dataset.links === key) return;
	line.dataset.links = key;
	line.empty();
	for (const link of links) {
		if (link.placeholder) {
			line.createSpan({ cls: 'is-placeholder', text: link.text, attr: { 'aria-hidden': 'true' } });
			continue;
		}
		if (link.disabled) {
			const span = line.createSpan({ cls: 'is-disabled' });
			if (link.icon) setIcon(span.createSpan({ cls: 'journal-prayer-nav-icon' }), link.icon);
			render_text(span, link);
			continue;
		}
		const a = line.createEl('a', { cls: 'internal-link', href: link.path });
		if (link.icon) setIcon(a.createSpan({ cls: 'journal-prayer-nav-icon' }), link.icon);
		if (link.arrow === 'prev') a.createSpan({ cls: 'journal-prayer-nav-arrow', text: '‹' });
		if (link.arrow) a.createSpan({ cls: 'journal-prayer-nav-date', text: link.text });
		else render_text(a, link);
		if (link.arrow === 'next') a.createSpan({ cls: 'journal-prayer-nav-arrow', text: '›' });
		if (link.aria) a.setAttr('aria-label', link.aria);
		a.addEventListener('click', (event) => {
			event.preventDefault();
			open(link.path, event);
		});
	}
}

/** The text of a link, or its full weekday (fixed width, so the neighbours do not move). */
function render_text(parent: HTMLElement, link: LineLink): void {
	const span = parent.createSpan();
	if (link.weekday) render_short_date(span, link.weekday, 'dddd');
	else span.setText(link.text);
}
