import { getLanguage, setIcon, setTooltip } from 'obsidian';
import { journal_icon } from '../views/icons';
import type { LongPressLabels } from '../views/long_press_labels';
import { t } from '../i18n';
import type { SectionDef } from '../settings';
import { display_date } from './journal_path';

/** A button after the section buttons, e.g. "Bible reading". */
export interface BarAction {
	label: string;
	on_click: () => void;
}

/**
 * Previous and next existing entry (a tap calls `go` with the date) and the button to the journal
 * overview; `labels` shows its label on mobile when held.
 */
export interface BarNav {
	prev: string | null;
	next: string | null;
	go: (date: string) => void;
	overview?: () => void;
	labels?: LongPressLabels | null;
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

/** Icon-only button to the journal overview. */
function add_overview_button(el: HTMLElement, open: () => void, labels: LongPressLabels | null): void {
	const label = t('command.open_journal_overview');
	const button = add_button(el, 'journal-prayer-nav-button is-overview is-icon-only', '', () => {
		if (!labels?.consume_click()) open();
	});
	setIcon(button.createSpan({ cls: 'journal-prayer-nav-icon' }), journal_icon());
	button.setAttr('aria-label', label);
	if (!labels) setTooltip(button, label);
}

/**
 * Fill `el` with the overview button, with the previous-entry button, one button per section (a tap calls `on_pick` with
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
	if (nav?.overview) add_overview_button(el, nav.overview, nav.labels ?? null);
	if (nav?.prev) add_nav_button(el, nav.prev, false, nav.go);
	for (const section of sections) {
		add_button(el, 'journal-prayer-section-button', section.heading, () => on_pick(section.id));
	}
	for (const action of actions) add_button(el, 'journal-prayer-action-button', action.label, action.on_click);
	if (nav?.next) add_nav_button(el, nav.next, true, nav.go);
}
