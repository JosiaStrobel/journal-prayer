import { type App, Platform, setIcon, type TFile } from 'obsidian';
import { t } from '../i18n';
import { add_menu_item, dom_menu } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import type { Impression } from './impressions';
import { add_share_items } from './impression_share';
import { matches_query } from './overview';
import type { RequestActions } from './request_actions';
import type { Subject } from './subjects';
import { short_date } from '../views/date_text';

/** An impression to pass on with its subject. */
export interface ShareItem {
	subject: Subject;
	impression: Impression;
}

/** Impressions marked to pass on and not yet passed on, oldest first (undated at the end). */
export function share_items(subjects: readonly Subject[]): ShareItem[] {
	const items = subjects.flatMap((subject) =>
		subject.impressions.filter((i) => i.share === 'open').map((impression) => ({ subject, impression })),
	);
	return items.sort((a, b) => {
		const da = a.impression.date;
		const db = b.impression.date;
		if (da === db) return 0;
		if (da === null) return 1;
		if (db === null) return -1;
		return da < db ? -1 : 1;
	});
}

/** True if the item matches the search: impression text, title and linked person. */
export function share_matches(item: ShareItem, query: string): boolean {
	return matches_query([item.impression.text, item.subject.title, item.subject.person?.name ?? ''], query);
}

/** Cards of impressions to pass on, for the section in tab "Ask". */
export class ShareCards {
	constructor(
		private readonly app: App,
		private readonly actions: RequestActions,
	) {}

	/** One impression: text, date and name; tap = open at the line (mobile: menu), hold = menu. */
	render_card(el: HTMLElement, { subject, impression }: ShareItem): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check is-impression' }), 'lightbulb');
		head.createSpan({ cls: 'journal-prayer-card-title', text: impression.text });
		head.createSpan({
			cls: 'journal-prayer-card-state',
			text: impression.date ? short_date(impression.date) : t('prayer.view.no_date'),
		});
		card.createDiv({ cls: 'journal-prayer-card-subject', text: subject.title });
		const show_menu = (at: PressPoint): void => {
			const menu = dom_menu();
			add_menu_item(menu, t('prayer.view.passed_on'), 'check-circle-2', 'green', () => void this.actions.impression_passed_on(subject.file, impression));
			add_menu_item(menu, t('prayer.view.dont_pass_on'), 'circle-slash', null, () => void this.actions.impression_unmark(subject.file, impression));
			add_menu_item(menu, t('prayer.view.open_note'), 'file-text', null, () => void this.open_at(subject.file, impression.line));
			add_share_items(menu, this.app, subject.file, impression);
			menu.showAtPosition(at);
		};
		on_press(
			card,
			(at) => (Platform.isMobile ? show_menu(at) : void this.open_at(subject.file, impression.line)),
			show_menu,
		);
	}

	/** Open a note in a new tab at a line. */
	private async open_at(file: TFile, line: number): Promise<void> {
		await this.app.workspace.getLeaf('tab').openFile(file, { eState: { line } });
	}
}
