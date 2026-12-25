/** Menu of an impression in the prayer detail: pass on, edit, delete, open the note. */

import { type App, Notice, type TFile } from 'obsidian';
import { t } from '../i18n';
import { add_menu_item, dom_menu } from '../views/menu_tooltips';
import type { PressPoint } from '../views/press';
import { ConfirmModal } from '../views/confirm_modal';
import { delete_impression, edit_impression, type Impression, mark_share } from './impressions';
import { add_share_items } from './impression_share';
import { split_audio_links } from './impression_text';
import type { RequestActions } from './request_actions';
import { short_text } from './request_actions';
import { TextModal } from './text_modal';

/** Show the menu of an impression at `at`. */
export function show_impression_menu(app: App, actions: RequestActions, file: TFile, impression: Impression, at: PressPoint): void {
	const menu = dom_menu();
	if (impression.share === 'open') {
		add_menu_item(menu, t('prayer.view.passed_on'), 'check-circle-2', 'green', () => void actions.impression_passed_on(file, impression));
		add_menu_item(menu, t('prayer.view.dont_pass_on'), 'circle-slash', null, () => void actions.impression_unmark(file, impression));
	} else {
		add_menu_item(menu, t('prayer.view.to_pass_on'), 'send', 'blue', () => void pass_on(actions, file, impression));
	}
	add_menu_item(menu, t('prayer.impression.edit'), 'pencil', null, () => ask_edit(app, actions, file, impression));
	add_menu_item(menu, t('prayer.impression.delete'), 'trash-2', 'red', () => ask_delete(app, actions, file, impression));
	add_menu_item(menu, t('prayer.view.open_note'), 'file-text', null, () => {
		void app.workspace.getLeaf('tab').openFile(file, { eState: { line: impression.line } });
	});
	add_share_items(menu, app, file, impression);
	menu.showAtPosition(at);
}

/** Mark the impression to pass on. */
async function pass_on(actions: RequestActions, file: TFile, impression: Impression): Promise<void> {
	const done = await actions.write(file, (current) => mark_share(current, impression.line, impression.raw), 'notice.impression_changed');
	if (done) new Notice(t('notice.impression_to_pass_on'));
}

/** Ask for the new text (audio links and fields stay) and write it. */
function ask_edit(app: App, actions: RequestActions, file: TFile, impression: Impression): void {
	new TextModal(
		app,
		{
			title: t('prayer.impression.edit_title'),
			label: '',
			placeholder: t('prayer.view.impression_placeholder'),
			button: t('prayer.impression.edit_button'),
			optional: false,
			multiline: true,
			value: split_audio_links(impression.text).text,
		},
		(value) => {
			void actions.write(file, (current) => edit_impression(current, impression.line, impression.raw, value), 'notice.impression_changed');
		},
	).open();
}

/** Ask before removing the impression from the prayer note (the journal line stays). */
function ask_delete(app: App, actions: RequestActions, file: TFile, impression: Impression): void {
	new ConfirmModal(
		app,
		t('prayer.impression.delete_title'),
		t('prayer.impression.delete_message', { text: short_text(impression.text) }),
		t('prayer.impression.delete'),
		() => {
			void (async () => {
				const done = await actions.write(file, (current) => delete_impression(current, impression.line, impression.raw), 'notice.impression_changed');
				if (done) new Notice(t('notice.impression_deleted'));
			})();
		},
	).open();
}
