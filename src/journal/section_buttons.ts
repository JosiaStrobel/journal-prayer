import { setIcon } from 'obsidian';
import { journal_icon, section_icon } from '../views/icons';
import type { LongPressLabels } from '../views/long_press_labels';
import { t } from '../i18n';
import type { SectionDef } from '../settings';
import { short_date } from '../views/date_text';

/** A button after the section buttons, e.g. "Bible reading". */
export interface BarAction {
	label: string;
	icon: string;
	on_click: () => void;
}

/**
 * Previous and next existing entry (a tap calls `go` with the date) and the button to the journal
 * overview; `labels` shows the labels of icon-only buttons on mobile when held.
 */
export interface BarNav {
	prev: string | null;
	next: string | null;
	go: (date: string) => void;
	overview?: () => void;
	labels?: LongPressLabels | null;
}

/** Class of the bar while it shows icons only (labels do not fit in one line). */
const COMPACT_CLASS = 'is-compact';

/** Buttons whose label shows when held on mobile: all in a compact bar, the overview button always. */
export const BAR_LABEL_SELECTOR = `.journal-prayer-bar.${COMPACT_CLASS} [aria-label], .is-overview[aria-label]`;

/**
 * Add a button with icon and label; it keeps the editor focused, so the keyboard on mobile does not
 * close and reopen. The click that ends a long press (label shown) does nothing.
 */
function add_button(
	el: HTMLElement,
	cls: string,
	icon: string,
	label: string,
	text: string,
	on_click: () => void,
	labels: LongPressLabels | null,
): HTMLButtonElement {
	const button = el.createEl('button', { cls: `journal-prayer-bar-button ${cls}` });
	setIcon(button.createSpan({ cls: 'journal-prayer-bar-icon' }), icon);
	if (text) button.createSpan({ cls: 'journal-prayer-bar-label', text });
	button.setAttr('aria-label', label);
	button.addEventListener('mousedown', (event) => event.preventDefault());
	button.addEventListener('click', () => {
		if (!labels?.consume_click()) on_click();
	});
	return button;
}

/** Arrow button to the previous or next entry, with its short date (date after the arrow on the left). */
function add_nav_button(el: HTMLElement, date: string, next: boolean, nav: BarNav): void {
	const label = `${t(next ? 'day.next_entry' : 'day.prev_entry')}: ${short_date(date)}`;
	const cls = `journal-prayer-nav-button ${next ? 'is-next' : 'is-prev'}`;
	add_button(el, cls, next ? 'chevron-right' : 'chevron-left', label, short_date(date), () => nav.go(date), nav.labels ?? null);
}

/**
 * Fill `el` with the previous-entry button at the left, the next-entry button at the right and in
 * the middle the overview button and a box with one button per section (a tap calls `on_pick` with
 * its id) and the actions. `BarFit` decides whether
 * the labels are shown.
 */
export function render_section_buttons(
	el: HTMLElement,
	sections: readonly SectionDef[],
	on_pick: (id: string) => void,
	actions: readonly BarAction[] = [],
	nav: BarNav | null = null,
): void {
	el.empty();
	const labels = nav?.labels ?? null;
	if (nav?.prev) add_nav_button(el, nav.prev, false, nav);
	const middle = el.createDiv({ cls: 'journal-prayer-bar-middle' });
	if (nav?.overview) {
		const label = t('command.open_journal_overview');
		// Own box, same shape as the box of the insert buttons next to it.
		const box = middle.createDiv({ cls: 'journal-prayer-bar-group' });
		const button = add_button(box, 'journal-prayer-nav-button is-overview', journal_icon(), label, '', nav.overview, labels);
		// Small back arrow before the journal icon: the overview is where one comes from.
		const arrow = createSpan({ cls: 'journal-prayer-bar-icon is-back' });
		setIcon(arrow, 'arrow-left');
		button.prepend(arrow);
	}
	// Insert buttons in one box, so they read as a group.
	const group = middle.createDiv({ cls: 'journal-prayer-bar-group' });
	for (const section of sections) {
		const pick = (): void => on_pick(section.id);
		add_button(group, `journal-prayer-section-button is-section-${section.id}`, section_icon(section.id), section.heading, section.heading, pick, labels);
	}
	for (const action of actions) {
		add_button(group, 'journal-prayer-action-button', action.icon, action.label, action.label, action.on_click, labels);
	}
	if (!group.hasChildNodes()) group.remove();
	if (nav?.next) add_nav_button(el, nav.next, true, nav);
}

/**
 * Shows the labels of a bar only while all buttons fit in one line, else icons only: watches the
 * bar's width; call `check()` after redrawing the buttons.
 */
export class BarFit {
	private readonly observer = new ResizeObserver(() => this.check());
	private bar: HTMLElement | null = null;

	/** Watch `bar` (stops watching the previous one). */
	watch(bar: HTMLElement): void {
		this.observer.disconnect();
		this.bar = bar;
		this.observer.observe(bar);
		this.check();
	}

	/** Measure with labels in one line; switch to icons only if they overflow. */
	check(): void {
		const bar = this.bar;
		if (!bar?.isConnected) return;
		bar.removeClass(COMPACT_CLASS);
		bar.toggleClass(COMPACT_CLASS, bar.scrollWidth > bar.clientWidth + 1);
	}

	disconnect(): void {
		this.observer.disconnect();
		this.bar = null;
	}
}
