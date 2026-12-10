import { type App, setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';
import { ask_icon, first_icon } from '../views/icons';
import { FIRE_DOUBLE_FROM_DAYS, fire_level, fire_size_px } from './prayer_fire';
import { on_press, type PressPoint } from '../views/press';
import type { LinkedPerson, Subject } from './subjects';
import { first_line, type PrayerRequest } from './requests';
import { short_date } from '../views/date_text';

/** Short state: prayed today, paused, open, next due date (own cycle) or last prayer (round). */
export function state_text(subject: Subject): string {
	if (subject.prayed_today) return t('prayer.view.prayed_today');
	if (subject.paused) return t('prayer.view.paused');
	if (subject.due) return t('prayer.view.due_now');
	if (subject.next) return short_date(subject.next);
	return subject.latest ? t('prayer.view.prayed_on', { date: short_date(subject.latest) }) : '';
}

/** Time in ms the burst of the fire lasts (as in `styles.css`), to resume it after a redraw. */
export const FIRE_BURST_MS = 1400;

/**
 * Prayer fire of a request: flame growing with the days, number next to it; from 100 days two
 * flames with the number inside; nothing at 0. `burst_ms`: time since "Prayed" while the burst
 * runs (resumed there after a redraw), else null.
 */
export function render_fire(el: HTMLElement, days: number, burst_ms: number | null = null): void {
	const level = fire_level(days);
	if (level === 0) return;
	const double = days >= FIRE_DOUBLE_FROM_DAYS;
	const fire = el.createSpan({ cls: `journal-prayer-fire is-level-${level}` });
	const icon = fire.createSpan({ cls: 'journal-prayer-fire-icon' });
	const flame = first_icon('flame', 'flame-kindling');
	if (double) {
		fire.addClass('is-double');
		for (let i = 0; i < 2; i++) setIcon(icon.createSpan({ cls: 'journal-prayer-fire-flame' }), flame);
		// Inside the icon, so it flares up with the flames.
		icon.createSpan({ cls: 'journal-prayer-fire-count', text: String(days) });
	} else {
		setIcon(icon, flame);
		fire.createSpan({ text: String(days) });
	}
	setTooltip(fire, t('prayer.view.fire_tooltip', { count: days }));
	fire.setCssProps({ '--journal-prayer-fire-size': `${fire_size_px(days)}px` });
	if (burst_ms === null) return;
	const new_look = fire_level(days - 1) < level || days === FIRE_DOUBLE_FROM_DAYS;
	fire.addClass(new_look ? 'is-level-up' : 'is-burst');
	fire.setCssProps({ '--journal-prayer-fire-elapsed': String(Math.round(burst_ms)) });
}

/** Linked person; tap opens the person's note, hold runs `hold`. Presses stay away from the card. */
export function render_person(app: App, el: HTMLElement, person: LinkedPerson, hold: (at: PressPoint) => void): void {
	const row = el.createDiv({ cls: 'journal-prayer-card-person' });
	row.toggleClass('is-unresolved', person.target === null);
	setIcon(row.createSpan({ cls: 'journal-prayer-card-person-icon' }), person.target ? 'link' : 'unlink');
	const name = row.createSpan({ cls: 'journal-prayer-card-person-name', text: person.name });
	const target = person.target;
	if (!target) return;
	for (const type of ['pointerdown', 'click', 'contextmenu'] as const)
		name.addEventListener(type, (evt) => evt.stopPropagation());
	on_press(name, () => void app.workspace.getLeaf('tab').openFile(target), hold);
}

/** Further lines of a request text below its first line; list markers shown as bullets. */
export function render_text_more(el: HTMLElement, text: string): void {
	const lines = text.split('\n').slice(1);
	if (lines.length === 0) return;
	const box = el.createDiv({ cls: 'journal-prayer-request-more' });
	for (const line of lines) {
		const indent = /^[ \t]*/.exec(line)![0].replace(/ {2}/g, '\t').replace(/ /g, '').length;
		const body = line.trim();
		const m = /^(?:[-*+]|\d+[.)])(?:[ \t]+\[.\])?[ \t]+(.*)$/.exec(body);
		const row = box.createDiv({ cls: `journal-prayer-request-line is-level-${Math.min(indent, 3)}` });
		if (m) row.addClass('is-item');
		row.setText(m ? m[1]! : body);
	}
}

/**
 * Tap or hold on a request opens its menu (tap: below the element). Presses stay away from the
 * card, where tap = expand and hold = card menu.
 */
export function press_request(el: HTMLElement, open_menu: (at: PressPoint) => void): void {
	for (const type of ['pointerdown', 'click', 'contextmenu'] as const)
		el.addEventListener(type, (evt) => evt.stopPropagation());
	on_press(
		el,
		() => {
			const rect = el.getBoundingClientRect();
			open_menu({ x: rect.left, y: rect.bottom });
		},
		open_menu,
	);
}

/** Open requests with their deadline; tap or hold opens the request menu. */
export function render_requests(
	el: HTMLElement,
	subject: Subject,
	request_menu: (request: PrayerRequest, at: PressPoint) => void,
): void {
	if (subject.open.length === 0) return;
	const list = el.createEl('ul', { cls: 'journal-prayer-card-requests' });
	for (const request of subject.open) {
		const li = list.createEl('li', { cls: 'journal-prayer-card-request' });
		li.createSpan({ text: first_line(request.text) });
		if (request.deadline) {
			const date = short_date(request.deadline);
			li.createSpan({ cls: 'journal-prayer-card-deadline', text: ` · ${t('prayer.view.until', { date })}` });
		}
		render_text_more(li, request.text);
		press_request(li, (at) => request_menu(request, at));
	}
}

/** Faint hint per request to ask about. */
export function render_asks(el: HTMLElement, subject: Subject): void {
	for (const request of subject.asks) {
		const row = el.createDiv({ cls: 'journal-prayer-card-ask' });
		setIcon(row.createSpan({ cls: 'journal-prayer-card-person-icon' }), ask_icon());
		row.createSpan({ text: t('prayer.view.ask_hint', { text: first_line(request.text) }) });
	}
}
