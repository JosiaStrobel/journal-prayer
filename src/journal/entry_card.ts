/** Cards of journal entries for the journal overview: date, section icons, preview or snippet. */

import { type App, getLanguage, Menu, Platform, setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';
import type { SectionDef } from '../settings';
import { display_date } from '../shared/dates';
import { first_icon } from '../views/icons';
import { item_color } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import { type AttachmentKind, attachment_kinds, entry_preview, type JournalEntry, section_ids } from './entry';
import type { Journal } from './journal';
import type { Snippet } from './journal_search';

/** Icon per default section id; other sections get a generic one. */
export function section_icon(id: string): string {
	switch (id) {
		case 'dream': return first_icon('moon-star', 'moon');
		case 'thoughts': return first_icon('lightbulb', 'message-square');
		case 'prayer': return first_icon('heart-handshake', 'hand-heart', 'heart');
		case 'bible': return first_icon('book-open', 'book');
		case 'evening': return first_icon('sunset', 'moon');
		default: return 'hash';
	}
}

const ATTACHMENT_ICONS: Record<AttachmentKind, string> = {
	image: 'image',
	audio: 'mic',
	video: 'video',
	pdf: 'file-text',
	other: 'paperclip',
};

/** Long local date with weekday, e.g. "Monday, December 7, 2026". */
export function long_date(date: string): string {
	return display_date(date, getLanguage(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** What the cards need from the view. */
export interface CardContext {
	app: App;
	journal: Journal;
	sections: readonly SectionDef[];
}

/** Short local date with weekday, e.g. "Mon, Dec 7, 2026". */
function short_date(date: string): string {
	return display_date(date, getLanguage(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * One entry as a card. Timeline: date and icons of its sections and attachments, then the preview.
 * Search hit (`snippet`): the snippet with highlighted words first, date and icons below on the
 * right; a similar hit is marked. Tap opens the note in a new tab, hold (right click) opens a menu.
 */
export function render_entry_card(
	el: HTMLElement,
	entry: JournalEntry,
	ctx: CardContext,
	snippet: Snippet | null = null,
	similar = false,
): void {
	const card = el.createDiv({ cls: 'journal-prayer-card journal-prayer-entry' });
	card.toggleClass('is-similar', similar);
	if (snippet) render_snippet(card, snippet, ctx.sections);
	const head = card.createDiv({ cls: snippet ? 'journal-prayer-entry-foot' : 'journal-prayer-entry-head' });
	if (similar) {
		const mark = head.createSpan({ cls: 'journal-prayer-entry-similar' });
		setIcon(mark, 'sparkles');
		setTooltip(mark, t('journal.view.similar_entry'));
	}
	const icons = head.createSpan({ cls: 'journal-prayer-entry-icons' });
	const date = head.createSpan({ cls: 'journal-prayer-entry-date', text: snippet ? short_date(entry.date) : long_date(entry.date) });
	// Timeline: date first, icons on the right.
	if (!snippet) head.prepend(date);
	const present = section_ids(entry);
	for (const def of ctx.sections.filter((d) => present.includes(d.id))) {
		const icon = icons.createSpan({ cls: `journal-prayer-entry-icon is-${def.id}` });
		setIcon(icon, section_icon(def.id));
		setTooltip(icon, def.heading);
	}
	for (const kind of attachment_kinds(entry)) {
		const icon = icons.createSpan({ cls: 'journal-prayer-entry-icon is-attachment' });
		setIcon(icon, ATTACHMENT_ICONS[kind]);
		setTooltip(icon, t(`journal.view.attachment_${kind}`));
	}
	if (!snippet) {
		const preview = entry_preview(entry);
		if (preview !== '') card.createDiv({ cls: 'journal-prayer-entry-preview', text: preview });
	}
	on_press(card, () => void open_entry(ctx, entry.date), (at) => show_entry_menu(ctx, entry.date, at));
}

/** Snippet with its section name and highlighted words. */
function render_snippet(card: HTMLElement, snippet: Snippet, sections: readonly SectionDef[]): void {
	const el = card.createDiv({ cls: 'journal-prayer-entry-preview is-snippet' });
	const heading = sections.find((d) => d.id === snippet.section)?.heading;
	if (heading) el.createSpan({ cls: 'journal-prayer-entry-section', text: `${heading}: ` });
	if (snippet.cut_start) el.appendText('…');
	let pos = 0;
	for (const [start, end] of snippet.marks) {
		el.appendText(snippet.text.slice(pos, start));
		el.createEl('mark', { text: snippet.text.slice(start, end) });
		pos = end;
	}
	el.appendText(snippet.text.slice(pos));
	if (snippet.cut_end) el.appendText('…');
}

/** Open the entry of a date in a new tab. */
async function open_entry(ctx: CardContext, date: string, split = false): Promise<void> {
	await ctx.journal.open_day(date, ctx.app.workspace.getLeaf(split ? 'split' : 'tab'));
}

/** Menu of an entry: open, open to the right (not on phones), copy link. */
function show_entry_menu(ctx: CardContext, date: string, at: PressPoint): void {
	const menu = new Menu();
	menu.addItem((item) => {
		item.setTitle(t('journal.view.open')).setIcon('file-text').onClick(() => void open_entry(ctx, date));
		item_color(item, 'blue');
	});
	if (!Platform.isPhone) {
		menu.addItem((item) => {
			item.setTitle(t('journal.view.open_right')).setIcon('separator-vertical').onClick(() => void open_entry(ctx, date, true));
			item_color(item, 'purple');
		});
	}
	menu.addItem((item) => {
		item.setTitle(t('journal.view.copy_link')).setIcon('link').onClick(() => void copy_link(ctx, date));
		item_color(item, 'orange');
	});
	menu.showAtPosition(at);
}

/** Copy a link to the entry of a date. */
async function copy_link(ctx: CardContext, date: string): Promise<void> {
	const file = ctx.app.vault.getFileByPath(ctx.journal.path_of(date));
	if (!file) return;
	await navigator.clipboard.writeText(ctx.app.fileManager.generateMarkdownLink(file, ''));
}
