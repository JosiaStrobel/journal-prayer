import { type App, getLanguage, Menu, Platform, setIcon, type TFile } from 'obsidian';
import { t } from '../i18n';
import { display_date } from '../shared/dates';
import { ask_icon } from '../views/icons';
import { add_menu_item } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import type { RequestActions } from './request_actions';
import { ask_since, first_line, type PrayerRequest } from './requests';
import { ShareCards, share_items, share_matches } from './share_section';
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

/** Number of requests to ask about plus impressions to pass on. */
export function ask_count(subjects: readonly Subject[]): number {
	return subjects.reduce((sum, s) => sum + s.asks.length, 0) + share_items(subjects).length;
}

/** Collapsible sections of tab "Ask". */
type AskSection = 'ask' | 'share';
const SECTIONS: readonly AskSection[] = ['ask', 'share'];

/** Local-storage key of the collapsed sections; per device, not in the synced data.json. */
const KEY = 'journal-prayer-ask-sections';
const SCHEMA_VERSION = 2;

/** Collapsed sections stored on this device (default: none); version 1 only knew "share". */
function load_collapsed(app: App): Set<AskSection> {
	const stored: unknown = app.loadLocalStorage(KEY);
	if (typeof stored !== 'object' || stored === null) return new Set();
	if ('collapsed' in stored && Array.isArray(stored.collapsed))
		return new Set(SECTIONS.filter((s) => (stored.collapsed as unknown[]).includes(s)));
	if ('share_collapsed' in stored && stored.share_collapsed === true) return new Set(['share']);
	return new Set();
}

/** Tab "Ask": sections of requests to ask about and of impressions to pass on, oldest first. */
export class AskTab {
	private readonly share: ShareCards;
	private collapsed: Set<AskSection> | null = null;

	constructor(
		private readonly app: App,
		private readonly actions: RequestActions,
	) {
		this.share = new ShareCards(app, actions);
	}

	/** Draw both sections with the items matching `query`; empty sections are left out. */
	render(el: HTMLElement, subjects: readonly Subject[], query: string): void {
		const all = subjects.flatMap((subject) => subject.asks.map((request) => ({ subject, request })));
		const items = sort_oldest(all.filter((i) => matches_query(request_search_texts(i.subject, i.request), query)));
		const all_share = share_items(subjects);
		const shares = all_share.filter((i) => share_matches(i, query));
		if (items.length === 0 && shares.length === 0) {
			const none = all.length === 0 && all_share.length === 0;
			el.createDiv({ cls: 'journal-prayer-empty', text: t(none ? 'prayer.view.none_ask' : 'prayer.view.no_matches') });
			return;
		}
		const searching = query.trim() !== '';
		if (items.length > 0)
			this.render_section(el, 'ask', t('prayer.view.section_ask', { count: items.length }), searching, (body) => {
				for (const item of items) this.render_card(body, item);
			});
		if (shares.length > 0)
			this.render_section(el, 'share', t('prayer.view.section_share', { count: shares.length }), searching, (body) => {
				for (const item of shares) this.share.render_card(body, item);
			});
	}

	/** Heading (tap = expand or collapse, stored per device) and body; expanded while searching (not stored). */
	private render_section(el: HTMLElement, id: AskSection, title: string, searching: boolean, fill: (body: HTMLElement) => void): void {
		const collapsed = (this.collapsed ??= load_collapsed(this.app));
		const section = el.createDiv({ cls: 'journal-prayer-section' });
		section.toggleClass('is-collapsed', !searching && collapsed.has(id));
		const heading = section.createEl('button', { cls: 'journal-prayer-section-heading' });
		setIcon(heading.createSpan({ cls: 'journal-prayer-section-chevron' }), 'chevron-down');
		heading.createSpan({ text: title });
		heading.addEventListener('click', () => {
			if (collapsed.has(id)) collapsed.delete(id);
			else collapsed.add(id);
			section.toggleClass('is-collapsed', collapsed.has(id));
			this.app.saveLocalStorage(KEY, { schemaVersion: SCHEMA_VERSION, collapsed: [...collapsed] });
		});
		fill(section.createDiv({ cls: 'journal-prayer-section-body' }));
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
