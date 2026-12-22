/** Links to journal notes: full path (the date names repeat in other day logs) with a display text. */

import type { Menu, TFile } from 'obsidian';
import { t } from '../i18n';
import { copy_text } from '../shared/clipboard';
import { item_color } from '../views/menu_tooltips';
import type { Journal } from './journal';
import { journal_wikilink } from './journal_path';

/** Copy a link to the journal note of `date`: shown as the date, or with `long` as the long title. */
export async function copy_journal_link(journal: Journal, file: TFile, date: string, long = false): Promise<void> {
	await copy_text(journal_wikilink(file.path, long ? journal.long_title(date) : date), 'notice.link_copied');
}

/** Menu items "Copy link" and "Copy link with long title" for the journal note of `date`. */
export function add_journal_link_items(menu: Menu, journal: Journal, file: TFile, date: string, color = false): void {
	for (const long of [false, true]) {
		menu.addItem((item) => {
			item
				.setTitle(t(long ? 'journal.view.copy_link_long' : 'journal.view.copy_link'))
				.setIcon('link')
				.onClick(() => void copy_journal_link(journal, file, date, long));
			if (color) item_color(item, 'orange');
		});
	}
}
