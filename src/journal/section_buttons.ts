import { getLanguage, setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';
import type { SectionDef } from '../settings';
import { display_date } from './journal_path';

/** A button after the section buttons, e.g. "Bible reading". */
export interface BarAction {
	label: string;
	on_click: () => void;
}

/** Previous and next existing entry; a tap calls `go` with the date. */
export interface BarNav {
	prev: string | null;
	next: string | null;
	go: (date: string) => void;
}

/** Add a button that keeps the editor focused, so the keyboard on mobile does not close and reopen. */
function add_button(el: HTMLElement, cls: string, text: string, on_click: () => void): HTMLButtonElement {
	const button = el.createEl('button', { cls, text });
	button.addEventListener('mousedown', (event) => event.preventDefault());
	button.addEventListener('click', on_click);
	return button;
}

/** Short date, e.g. "3. Dez." or "3. Dez. 2025" outside the current year. */
function short_date(date: string): string {
	const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
	if (date.slice(0, 4) !== String(new Date().getFullYear())) options.year = 'numeric';
	return display_date(date, getLanguage(), options);
}

/** Arrow button to the previous or next entry, with its short date. */
function add_nav_button(el: HTMLElement, date: string, next: boolean, go: (date: string) => void): void {
	const button = add_button(el, `journal-prayer-nav-button ${next ? 'is-next' : 'is-prev'}`, '', () => go(date));
	const add_icon = (): void => setIcon(button.createSpan({ cls: 'journal-prayer-nav-icon' }), next ? 'chevron-right' : 'chevron-left');
	if (!next) add_icon();
	button.createSpan({ text: short_date(date) });
	if (next) add_icon();
	setTooltip(button, t(next ? 'day.next_entry' : 'day.prev_entry'));
}

/**
 * Fill `el` with the previous-entry button, one button per section (a tap calls `on_pick` with
 * its id), the actions and the next-entry button.
 */
export function render_section_buttons(
	el: HTMLElement,
	sections: readonly SectionDef[],
	on_pick: (id: string) => void,
	actions: readonly BarAction[] = [],
	nav: BarNav | null = null,
): void {
	el.empty();
	if (nav?.prev) add_nav_button(el, nav.prev, false, nav.go);
	for (const section of sections) {
		add_button(el, 'journal-prayer-section-button', section.heading, () => on_pick(section.id));
	}
	for (const action of actions) add_button(el, 'journal-prayer-action-button', action.label, action.on_click);
	if (nav?.next) add_nav_button(el, nav.next, true, nav.go);
}
