import { type App, getLanguage, Menu, setIcon, type TFile } from 'obsidian';
import { t } from '../i18n';
import { display_date } from '../shared/dates';
import { ask_icon } from '../views/icons';
import { on_press } from '../views/press';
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

	/** One request: text, date, subject and notes; tap = open at the line, hold = menu. */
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
		on_press(
			card,
			() => void this.open_at(subject.file, request.line),
			(at) => {
				const menu = new Menu();
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.open_note'))
						.setIcon('file-text')
						.onClick(() => void this.open_at(subject.file, request.line)),
				);
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.edit_request'))
						.setIcon('pencil')
						.onClick(() => this.actions.ask_edit(subject.file, request)),
				);
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.add_update'))
						.setIcon('message-square-plus')
						.onClick(() => this.actions.ask_update(subject.file, request)),
				);
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.answer_item'))
						.setIcon('check-circle-2')
						.onClick(() => this.actions.ask_close(subject.file, request, 'answered')),
				);
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.archive_item'))
						.setIcon('archive')
						.onClick(() => this.actions.ask_close(subject.file, request, 'archived')),
				);
				menu.addItem((item) =>
					item
						.setTitle(t('prayer.view.back_to_active'))
						.setIcon('undo-2')
						.onClick(() => void this.actions.back_to_active(subject.file, request)),
				);
				menu.showAtPosition(at);
			},
		);
	}

	/** Open a note in a new tab at a line. */
	private async open_at(file: TFile, line: number): Promise<void> {
		await this.app.workspace.getLeaf('tab').openFile(file, { eState: { line } });
	}
}
