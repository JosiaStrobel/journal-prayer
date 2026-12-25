import { type App, type Component, Keymap, MarkdownView, TFile, Vault } from 'obsidian';
import { t } from '../i18n';
import { NOTE_STYLES, type NoteStyle, type PluginSettings } from '../settings';
import { format_date_as, short_date_no_year } from '../views/date_text';
import { event_icon, journal_icon } from '../views/icons';
import { add_menu_item, dom_menu } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import { day_log_links, day_log_of, in_day_log_folder, log_dates, type DayLogFile } from './day_logs';
import { EVENT_ENTRIES_CLASS, fill_event_entries } from './event_entries';
import type { EventIndex } from './event_index';
import { dated_in_event, type JournalEvent } from './events';
import type { JournalIndex } from './journal_index';
import { event_line_links } from './event_line';
import { DAY_VIEW_TYPE, type Journal } from './journal';
import { add_journal_link_items } from './journal_link';
import { ask_new_event } from './new_event';
import { adjacent_dates, journal_path } from './journal_path';
import { JOURNAL_VIEW_TYPE, open_journal_view } from './journal_view';
import { fill_log_line, type LineLink, LOGS_CLASS } from './log_line';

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
 * shows a long date title in place of the inline title (file name unchanged) and below it links to
 * the events and linked day logs of that date. Day files of a linked log get a line to the previous
 * and next file of that log and to the journal note of the day. Event notes show the journal
 * entries of their days below title and properties.
 */
export class JournalNoteDisplay {
	constructor(
		private readonly app: App,
		private readonly journal: Journal,
		private readonly events: EventIndex,
		private readonly index: JournalIndex,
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
		component.register(this.events.on_change(update));
		component.register(this.index.on_change(update));
		component.register(() =>
			this.each_view((view) => {
				view.containerEl.removeClass(NOTE_CLASS, HIDE_PROPERTIES_CLASS, ...style_classes());
				for (const inline of inline_titles(view)) {
					show_title(inline, null, () => undefined);
					show_links(inline, [], () => undefined);
					own_sibling(inline, EVENT_ENTRIES_CLASS)?.remove();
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
				? [
						...event_line_links(this.events.on(date), date),
						...day_log_links(settings.linkedDayLogs, date, exists).map((link) => ({ text: link.label, path: link.path })),
					]
				: log
					? this.log_nav(log, settings.journalFolder, exists)
					: [];
			const source = view.file?.path ?? '';
			const open = (path: string, event: MouseEvent): void =>
				void this.app.workspace.openLinkText(path, source, Keymap.isModEvent(event));
			for (const inline of inline_titles(view)) {
				show_title(inline, title, (at) => this.title_menu(view, at));
				show_links(inline, links, open, log !== null && !date);
			}
			const event = !date && !log && view.file ? (this.events.all().find((e) => e.path === view.file?.path) ?? null) : null;
			this.show_event(view, event);
		});
		for (const el of this.journal_view_containers()) set_style(el, settings.journalNoteStyle);
	}

	/** Show the entries of `event` below the title (and properties) of each mode; null removes them. */
	private show_event(view: MarkdownView, event: JournalEvent | null): void {
		for (const inline of inline_titles(view)) {
			let box = own_sibling(inline, EVENT_ENTRIES_CLASS);
			if (!event) {
				box?.remove();
				continue;
			}
			if (!box) box = createDiv({ cls: EVENT_ENTRIES_CLASS });
			place_after(properties_after(inline) ?? inline, box);
		}
		if (event) void this.fill_event(view, event);
	}

	/** Fill the entry boxes of an event note once the journal index is read. */
	private async fill_event(view: MarkdownView, event: JournalEvent): Promise<void> {
		const entries = dated_in_event(await this.index.entries(), event);
		if (view.file?.path !== event.path) return;
		const ctx = { app: this.app, journal: this.journal, sections: this.settings().sections };
		for (const inline of inline_titles(view)) {
			const box = own_sibling(inline, EVENT_ENTRIES_CLASS);
			if (box) fill_event_entries(box, event, entries, ctx);
		}
	}

	/** Menu on the own title (right click, hold): copy a link to the journal note shown in `view`, new event from its date. */
	private title_menu(view: MarkdownView, at: PressPoint): void {
		const file = view.file;
		const date = file ? this.journal.date_of(file.path) : null;
		if (!file || !date) return;
		const menu = dom_menu();
		add_journal_link_items(menu, this.journal, file, date);
		menu.addSeparator();
		add_menu_item(menu, t('new_entry.new_event'), event_icon(), 'purple', () =>
			ask_new_event(this.app, this.journal, () => this.app.workspace.getLeaf(false), date),
		);
		menu.showAtPosition(at);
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
			// Middle: journal icon (calendar at this month) and full weekday (journal note, or the day
			// view without one: then faint).
			{
				text: '',
				weekday: file.date,
				path: journal,
				icon: journal_icon(),
				icon_action: () => void open_journal_view(this.app, file.date),
				icon_aria: t('day_logs.calendar'),
				...(exists(journal)
					? { aria: t('day_logs.journal') }
					: {
							aria: t('day_logs.journal_empty'),
							faint: true,
							action: (event: MouseEvent) =>
								void this.journal.open_day(file.date, this.app.workspace.getLeaf(Keymap.isModEvent(event))),
						}),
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

/** Obsidian's properties block next to the inline title, if shown there (internal DOM). */
function properties_after(inline: HTMLElement): HTMLElement | null {
	const parent = inline.parentElement;
	if (!parent) return null;
	const el = Array.from(parent.children).find((child) => child.hasClass('metadata-container'));
	return el?.instanceOf(HTMLElement) ? el : null;
}

/** Make sure `el` comes right after `before`. */
function place_after(before: HTMLElement, el: HTMLElement): void {
	if (before.nextElementSibling !== el) before.insertAdjacentElement('afterend', el);
}

/**
 * Show `title` instead of an inline title, or restore the inline title for null. The own element
 * also carries `inline-title`, so it looks the same and hides with Obsidian's "Show inline title".
 * Right click or hold on it runs `menu` (bound once, when the element is created for its view).
 */
function show_title(inline: HTMLElement, title: string | null, menu: (at: PressPoint) => void): void {
	let own = own_sibling(inline, TITLE_CLASS);
	inline.toggleClass(INLINE_HIDDEN_CLASS, title !== null);
	if (title === null) {
		own?.remove();
		return;
	}
	if (!own) {
		own = createDiv({ cls: ['inline-title', TITLE_CLASS] });
		on_press(own, () => undefined, menu);
	}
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
	fill_log_line(line, links, open);
}
