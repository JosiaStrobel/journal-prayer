import { type App, Platform, setIcon, type TFile } from 'obsidian';
import { t } from '../i18n';
import { ask_icon } from '../views/icons';
import { add_menu_item, dom_menu } from '../views/menu_tooltips';
import { on_press, type PressPoint } from '../views/press';
import { matches_query, sort_answered } from './overview';
import type { ClosedState } from './request_edit';
import type { RequestActions } from './request_actions';
import { first_line, type PrayerRequest } from './requests';
import { render_fire, render_text_more } from './subject_parts';
import { request_search_texts, type Subject } from './subjects';
import { short_date } from '../views/date_text';

/** Local-storage key of the collapsed sections; per device, not in the synced data.json. */
const KEY = 'journal-prayer-answered-sections';
const SCHEMA_VERSION = 1;
const SECTIONS: readonly ClosedState[] = ['answered', 'archived'];
/** Collapsed until the user opens it on this device. */
const DEFAULT_COLLAPSED: readonly ClosedState[] = ['archived'];

/** Collapsed sections stored on this device, else the default. */
function load_collapsed(app: App): Set<ClosedState> {
	const stored: unknown = app.loadLocalStorage(KEY);
	if (typeof stored === 'object' && stored !== null && 'collapsed' in stored && Array.isArray(stored.collapsed)) {
		return new Set(SECTIONS.filter((s) => (stored.collapsed as unknown[]).includes(s)));
	}
	return new Set(DEFAULT_COLLAPSED);
}

/** Tab "Answered": collapsible sections of answered and archived requests, newest first. */
export class AnsweredTab {
	private collapsed: Set<ClosedState> | null = null;

	constructor(
		private readonly app: App,
		private readonly actions: RequestActions,
	) {}

	/**
	 * Draw both sections with the requests matching `query`; empty sections are left out. While
	 * searching, sections are shown expanded (not stored).
	 */
	render(el: HTMLElement, subjects: readonly Subject[], query: string): void {
		const all = subjects.flatMap((subject) => subject.requests.map((request) => ({ subject, request })));
		if (!all.some((item) => item.request.state !== 'open')) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.none_answered') });
			return;
		}
		const found = all.filter((item) => matches_query(request_search_texts(item.subject, item.request), query));
		const searching = query.trim() !== '';
		let shown = 0;
		for (const state of SECTIONS) {
			const items = sort_answered(
				found.filter((item) => item.request.state === state),
				(item) => (state === 'answered' ? item.request.answered_on : item.request.archived_on),
			);
			shown += items.length;
			if (items.length > 0) this.render_section(el, state, items, searching);
		}
		if (shown === 0) el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.no_matches') });
	}

	/** Heading (tap = expand or collapse) and the cards of one state. */
	private render_section(
		el: HTMLElement,
		state: ClosedState,
		items: readonly { subject: Subject; request: PrayerRequest }[],
		expanded: boolean,
	): void {
		this.collapsed ??= load_collapsed(this.app);
		const section = el.createDiv({ cls: 'journal-prayer-section' });
		section.toggleClass('is-collapsed', !expanded && this.collapsed.has(state));
		const heading = section.createEl('button', { cls: 'journal-prayer-section-heading' });
		setIcon(heading.createSpan({ cls: 'journal-prayer-section-chevron' }), 'chevron-down');
		heading.createSpan({ text: t(`prayer.view.section_${state}`, { count: items.length }) });
		heading.addEventListener('click', () => this.toggle(section, state));
		const body = section.createDiv({ cls: 'journal-prayer-section-body' });
		for (const { subject, request } of items) this.render_card(body, subject, request, state);
	}

	/** Expand or collapse a section and remember it on this device. */
	private toggle(section: HTMLElement, state: ClosedState): void {
		const collapsed = (this.collapsed ??= load_collapsed(this.app));
		if (collapsed.has(state)) collapsed.delete(state);
		else collapsed.add(state);
		section.toggleClass('is-collapsed', collapsed.has(state));
		this.app.saveLocalStorage(KEY, { schemaVersion: SCHEMA_VERSION, collapsed: [...collapsed] });
	}

	/** One closed request: text, date, subject and notes; tap = open at the line (mobile: menu, it has "Open note"), hold = menu. */
	private render_card(el: HTMLElement, subject: Subject, request: PrayerRequest, state: ClosedState): void {
		const card = el.createDiv({ cls: 'journal-prayer-card' });
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		const icon = head.createSpan({ cls: `journal-prayer-card-check is-${state}` });
		setIcon(icon, state === 'answered' ? 'check-circle-2' : 'archive');
		head.createSpan({ cls: 'journal-prayer-card-title', text: first_line(request.text) });
		render_fire(head, subject.fire.get(request) ?? 0);
		const on = state === 'answered' ? request.answered_on : request.archived_on;
		head.createSpan({
			cls: 'journal-prayer-card-state',
			text: on ? short_date(on) : t('prayer.view.no_date'),
		});
		render_text_more(card, request.text);
		card.createDiv({ cls: 'journal-prayer-card-subject', text: subject.title });
		const notes = request.notes.filter((n) => n.trim() !== '');
		if (notes.length > 0) {
			const box = card.createDiv({ cls: 'journal-prayer-card-notes' });
			for (const note of notes) box.createDiv({ text: note.replace(/^[-*+][ \t]+/, '') });
		}
		const show_menu = (at: PressPoint): void => {
			const menu = dom_menu();
			add_menu_item(menu, t('prayer.view.open_note'), 'file-text', null, () => void this.open_at(subject.file, request.line));
			add_menu_item(menu, t('prayer.view.add_closing_note'), 'message-square-plus', 'purple', () =>
				this.actions.ask_closing_note(subject.file, request),
			);
			const to_archived = state === 'answered';
			add_menu_item(
				menu,
				t(to_archived ? 'prayer.view.switch_to_archived' : 'prayer.view.switch_to_answered'),
				to_archived ? 'archive' : 'check-circle-2',
				to_archived ? 'yellow' : 'green',
				() => void this.actions.switch(subject.file, request),
			);
			add_menu_item(menu, t('prayer.view.ask_later'), ask_icon(), 'orange', () => void this.actions.ask_later(subject.file, request));
			add_menu_item(menu, t('prayer.view.take_back'), 'undo-2', null, () => void this.actions.reopen(subject.file, request));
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
