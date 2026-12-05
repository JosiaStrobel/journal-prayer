import { type App, getLanguage, setIcon } from 'obsidian';
import { t } from '../i18n';
import { display_date } from '../shared/dates';
import { ask_icon } from '../views/icons';
import { on_press, type PressPoint } from '../views/press';
import type { LinkedPerson, Subject } from './subjects';

/** Short state: prayed today, paused, due, or the next due date. */
export function state_text(subject: Subject): string {
	if (subject.prayed_today) return t('prayer.view.prayed_today');
	if (subject.paused) return t('prayer.view.paused');
	if (subject.due) return t('prayer.view.due_now');
	return subject.next ? display_date(subject.next, getLanguage(), { day: 'numeric', month: 'short' }) : '';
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

/** Open requests with their deadline. */
export function render_requests(el: HTMLElement, subject: Subject): void {
	if (subject.open.length === 0) return;
	const list = el.createEl('ul', { cls: 'journal-prayer-card-requests' });
	for (const request of subject.open) {
		const li = list.createEl('li', { text: request.text });
		if (request.deadline) {
			const date = display_date(request.deadline, getLanguage(), { day: 'numeric', month: 'short' });
			li.createSpan({ cls: 'journal-prayer-card-deadline', text: ` · ${t('prayer.view.until', { date })}` });
		}
	}
}

/** Faint hint per request to ask about. */
export function render_asks(el: HTMLElement, subject: Subject): void {
	for (const request of subject.asks) {
		const row = el.createDiv({ cls: 'journal-prayer-card-ask' });
		setIcon(row.createSpan({ cls: 'journal-prayer-card-person-icon' }), ask_icon());
		row.createSpan({ text: t('prayer.view.ask_hint', { text: request.text }) });
	}
}
