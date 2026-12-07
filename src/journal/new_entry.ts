/** Quickly open or start the entry of today, yesterday or a chosen day. */

import { type App, Menu, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import { add_days, format_date } from '../shared/dates';
import { DateModal } from '../views/date_modal';
import { first_icon } from '../views/icons';
import { add_menu_item } from '../views/menu_tooltips';
import type { Journal } from './journal';

/** Ask for a day (at most today) and open its note or day view. */
export function choose_day(app: App, journal: Journal, leaf: () => WorkspaceLeaf): void {
	const today = format_date(new Date());
	new DateModal(app, { title: t('new_entry.choose_title'), button: t('new_entry.open'), range: false, from: today, max: today }, (date) => {
		if (date > today) return;
		void journal.open_day(date, leaf());
	}).open();
}

/** Menu of the "+" button: today, yesterday, choose date; each opens in a new tab. */
export function show_new_entry_menu(app: App, journal: Journal, at: { x: number; y: number }): void {
	const leaf = (): WorkspaceLeaf => app.workspace.getLeaf('tab');
	const today = format_date(new Date());
	const menu = new Menu();
	add_menu_item(menu, t('new_entry.today'), first_icon('calendar-check', 'calendar'), 'blue', () => void journal.open_day(today, leaf()));
	add_menu_item(menu, t('new_entry.yesterday'), first_icon('calendar-minus', 'calendar'), null, () => {
		void journal.open_day(add_days(today, -1), leaf());
	});
	add_menu_item(menu, t('new_entry.choose'), first_icon('calendar-search', 'calendar-days'), null, () => choose_day(app, journal, leaf));
	menu.showAtPosition(at);
}
