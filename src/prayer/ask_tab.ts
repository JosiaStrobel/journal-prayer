import { type App, getLanguage, Menu, Platform, setIcon, type TFile } from 'obsidian';
import { t } from '../i18n';
import { display_date } from '../shared/dates';
import { ask_icon } from '../views/icons';
import { add_menu_item } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import type { RequestActions } from './request_actions';
import { ask_since, first_line, type PrayerRequest } from './requests';
import { render_text_more } from './subject_parts';
import { matches_query } from './overview';
import { request_search_texts, type Subject } from './subjects';

/** A request to ask about with its subject. */
interface AskItem {
	subject: Subject;
	request: PrayerRequest;
}

/** Oldest first; items without a date at the end; ties keep their order. */
function sort_oldest(items: readonly AskItem[]): AskItem[] {
	return [...items].sort((a, b) => {
		const da = ask_since(a.request);
		const db = ask_since(b.request);
		if (da === db) return 0;
		if (da === null) return 1;
		if (db === null) return -1;
		return da < db ? -1 : 1;
	});
}

/** Number of requests to ask about. */
export function ask_count(subjects: readonly Subject[]): number {
	return subjects.reduce((sum, s) => sum + s.asks.length, 0);
}

/** Tab "Ask": requests whose date has passed, to ask how they turned out. */
export class AskTab {
	constructor(
		private readonly app: App,
		private readonly actions: RequestActions,
	) {}

	/** Draw the cards matching `query`, oldest first. */
	render(el: HTMLElement, subjects: readonly Subject[], query: string): void {
		const all = subjects.flatMap((subject) => subject.asks.map((request) => ({ subject, request })));
		const items = sort_oldest(all.filter((i) => matches_query(request_search_texts(i.subject, i.request), query)));
		if (items.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t(all.length === 0 ? 'prayer.view.none_ask' : 'prayer.view.no_matches') });
			return;
		}
		for (const item of items) this.render_card(el, item);
	}

	/** One request: text, date, subject and notes; tap = open at the line (mobile: menu, it has "Open note"), hold = menu. */
	private render_card(el: HTMLElement, { subject, request }: AskItem): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check is-ask' }), ask_icon());
		head.createSpan({ cls: 'journal-prayer-card-title', text: first_line(request.text) });
		const since = ask_since(request);
		const date = since ? display_date(since, getLanguage(), { day: 'numeric', month: 'short' }) : t('prayer.view.no_date');
		head.createSpan({
			cls: 'journal-prayer-card-state',
			text: request.state === 'open' && since ? t('prayer.view.deadline_on', { date }) : date,
		});
		render_text_more(card, request.text);
		card.createDiv({ cls: 'journal-prayer-card-subject', text: subject.title });
		const notes = request.notes.filter((n) => n.trim() !== '');
		if (notes.length > 0) {
			const box = card.createDiv({ cls: 'journal-prayer-card-notes' });
			for (const note of notes) box.createDiv({ text: note.replace(/^[-*+][ \t]+/, '') });
		}
		const show_menu = (at: PressPoint): void => {
			const menu = new Menu();
			add_menu_item(menu, t('prayer.view.open_note'), 'file-text', null, () => void this.open_at(subject.file, request.line));
			add_menu_item(menu, t('prayer.view.edit_request'), 'pencil', 'blue', () => this.actions.ask_edit(subject.file, request));
			add_menu_item(menu, t('prayer.view.add_update'), 'message-square-plus', 'purple', () => this.actions.ask_update(subject.file, request));
			add_menu_item(menu, t('prayer.view.answer_item'), 'check-circle-2', 'green', () => this.actions.ask_close(subject.file, request, 'answered'));
			add_menu_item(menu, t('prayer.view.archive_item'), 'archive', 'yellow', () => this.actions.ask_close(subject.file, request, 'archived'));
			add_menu_item(menu, t('prayer.view.back_to_active'), 'undo-2', null, () => void this.actions.back_to_active(subject.file, request));
			menu.showAtPosition(at);
		};
		on_press(
			card,
			(at) => (Platform.isMobile ? show_menu(at) : void this.open_at(subject.file, request.line)),
			show_menu,
		);
	}

	/** Open a note in a new tab at a line. */
	private async open_at(file: TFile, line: number): Promise<void> {
		await this.app.workspace.getLeaf('tab').openFile(file, { eState: { line } });
	}
}
