/** Line of links to the events and linked day logs (journal note, day view, calendar field) and the navigation line of log files. */

import { setIcon } from 'obsidian';
import { t } from '../i18n';
import { render_short_date } from '../views/date_text';

/** Class of the line (also for own CSS snippets). */
export const LOGS_CLASS = 'journal-prayer-day-logs';

/** One link of the line. */
export interface LineLink {
	text: string;
	path: string;
	aria?: string;
	/** Arrow before (prev) or after (next) the text; on phones only the arrow is shown (CSS). */
	arrow?: 'prev' | 'next';
	/** Date whose full weekday is shown in place of the text, as wide as the widest weekday name. */
	weekday?: string;
	/** Icon before the text. */
	icon?: string;
	/** Makes the icon a link of its own that runs this on click (the text keeps the link's target). */
	icon_action?: (event: MouseEvent) => void;
	/** Label of the icon link. */
	icon_aria?: string;
	/** Shown faint, e.g. a missing journal note; still a link if it has an `action`. */
	faint?: boolean;
	/** Runs on click instead of opening `path` (e.g. the day view for a missing note). */
	action?: (event: MouseEvent) => void;
	/** Invisible stand-in that only keeps the place of a missing link. */
	placeholder?: boolean;
	/** Extra CSS class of the link, e.g. `is-event`. */
	cls?: string;
	/** Muted text after the main text, e.g. "Day 3/5" of an event. */
	note?: string;
}

/** Create a line with `links` at the end of `parent`. */
export function render_log_line(
	parent: HTMLElement,
	links: readonly LineLink[],
	open: (path: string, event: MouseEvent) => void,
): HTMLElement {
	const line = parent.createDiv({ cls: LOGS_CLASS, attr: { 'aria-label': t('day_logs.aria') } });
	fill_log_line(line, links, open);
	return line;
}

/** Fill `line` with `links`; redraws only if they changed. */
export function fill_log_line(
	line: HTMLElement,
	links: readonly LineLink[],
	open: (path: string, event: MouseEvent) => void,
): void {
	const key = links
		.map((link) => [link.placeholder, link.faint, link.action !== undefined, link.icon_action !== undefined, link.arrow, link.icon, link.weekday, link.text, link.note, link.cls, link.path].join('|'))
		.join('\n');
	if (line.dataset.links === key) return;
	line.dataset.links = key;
	line.empty();
	for (const link of links) {
		if (link.placeholder) {
			line.createSpan({ cls: 'is-placeholder', text: link.text, attr: { 'aria-hidden': 'true' } });
			continue;
		}
		// With its own icon link, icon and text share one slot of the line.
		const parent = link.icon_action ? line.createSpan({ cls: 'journal-prayer-nav-pair' }) : line;
		const icon_action = link.icon_action;
		if (link.icon && icon_action) {
			const icon = parent.createEl('a', { cls: 'is-action journal-prayer-nav-icon-link' });
			setIcon(icon.createSpan({ cls: 'journal-prayer-nav-icon' }), link.icon);
			if (link.icon_aria) icon.setAttr('aria-label', link.icon_aria);
			icon.addEventListener('click', (event) => {
				event.preventDefault();
				icon_action(event);
			});
		}
		const a = link.action
			? parent.createEl('a', { cls: 'is-action' })
			: parent.createEl('a', { cls: 'internal-link', href: link.path });
		a.toggleClass('is-faint', link.faint === true);
		if (link.cls) a.addClass(link.cls);
		if (link.icon && !icon_action) setIcon(a.createSpan({ cls: 'journal-prayer-nav-icon' }), link.icon);
		if (link.arrow === 'prev') a.createSpan({ cls: 'journal-prayer-nav-arrow', text: '‹' });
		if (link.arrow) a.createSpan({ cls: 'journal-prayer-nav-date', text: link.text });
		else render_text(a, link);
		if (link.note) a.createSpan({ cls: 'journal-prayer-line-note', text: link.note });
		if (link.arrow === 'next') a.createSpan({ cls: 'journal-prayer-nav-arrow', text: '›' });
		if (link.aria) a.setAttr('aria-label', link.aria);
		a.addEventListener('click', (event) => {
			event.preventDefault();
			if (link.action) link.action(event);
			else open(link.path, event);
		});
	}
}

/** The text of a link, or its full weekday (fixed width, so the neighbours do not move). */
function render_text(parent: HTMLElement, link: LineLink): void {
	const span = parent.createSpan();
	if (link.weekday) render_short_date(span, link.weekday, 'dddd');
	else span.setText(link.text);
}
