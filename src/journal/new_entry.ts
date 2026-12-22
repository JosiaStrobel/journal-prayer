/** Quickly open or start the entry of today, yesterday or a chosen day. */

import { type App, Menu, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import { add_days, format_date } from '../shared/dates';
import { ChoiceModal } from '../views/choice_modal';
import { DateModal } from '../views/date_modal';
import { short_date } from '../views/date_text';
import { event_icon, first_icon } from '../views/icons';
import { add_menu_item } from '../views/menu_tooltips';
import type { Journal } from './journal';
import { night_yesterday } from './night';
import { ask_new_event } from './new_event';

/**
 * Open today's entry. At night (before 4:00) and while today has no note, first ask whether the
 * entry of yesterday is meant; `current` is the date of the note the request comes from, if any.
 * Coming from the "+" of the last entry (`confirm`), always ask before creating today's note.
 */
export function open_today(
	app: App,
	journal: Journal,
	leaf: () => WorkspaceLeaf,
	{ current = null, confirm = false }: { current?: string | null; confirm?: boolean } = {},
): void {
	const now = new Date();
	const today = format_date(now);
	const open = (date: string): void => void journal.open_day(date, leaf());
	if (app.vault.getFileByPath(journal.path_of(today))) return open(today);
	const yesterday = night_yesterday(now);
	if (yesterday && yesterday !== current) {
		new ChoiceModal(app, t('new_entry.night_title'), t('new_entry.night_message'), [
			{ text: `${t('new_entry.today')} (${short_date(today)})`, on_choose: () => open(today) },
			{ text: `${t('new_entry.yesterday')} (${short_date(yesterday)})`, cta: true, on_choose: () => open(yesterday) },
		]).open();
	} else if (confirm) {
		new ChoiceModal(app, t('new_entry.today_title'), t('new_entry.today_message', { date: short_date(today) }), [
			{ text: t('new_entry.create'), cta: true, on_choose: () => open(today) },
		]).open();
	} else open(today);
}

/** Ask for a day (at most today) and open its note or day view. */
export function choose_day(app: App, journal: Journal, leaf: () => WorkspaceLeaf): void {
	const today = format_date(new Date());
	new DateModal(app, { title: t('new_entry.choose_title'), button: t('new_entry.open'), range: false, from: today, max: today }, (date) => {
		if (date > today) return;
		void journal.open_day(date, leaf());
	}).open();
}

/** Menu of the "+" button: today, yesterday, choose date, new event; each opens in a new tab. */
export function show_new_entry_menu(app: App, journal: Journal, at: { x: number; y: number }): void {
	const leaf = (): WorkspaceLeaf => app.workspace.getLeaf('tab');
	const today = format_date(new Date());
	const menu = new Menu();
	add_menu_item(menu, t('new_entry.today'), first_icon('calendar-check', 'calendar'), 'blue', () => open_today(app, journal, leaf));
	add_menu_item(menu, t('new_entry.yesterday'), first_icon('calendar-minus', 'calendar'), null, () => {
		void journal.open_day(add_days(today, -1), leaf());
	});
	add_menu_item(menu, t('new_entry.choose'), first_icon('calendar-search', 'calendar-days'), null, () => choose_day(app, journal, leaf));
	menu.addSeparator();
	add_menu_item(menu, t('new_entry.new_event'), event_icon(), 'purple', () => ask_new_event(app, journal, leaf));
	menu.showAtPosition(at);
}
