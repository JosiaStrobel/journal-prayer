import { type App, setIcon } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { on_press, type PressPoint } from '../views/press';
import { group_by_list, matches_query } from './overview';
import type { PrayerRequest } from './requests';
import { render_asks, render_person, render_requests, state_text } from './subject_parts';
import type { Subject } from './subjects';

/** What tab "all" needs from the overview. */
export interface AllHooks {
	/** Draw a list heading. */
	heading(el: HTMLElement, list: string): void;
	/** Card menu of a subject. */
	menu(subject: Subject, at: PressPoint): void;
	/** Menu of one open request. */
	request_menu(subject: Subject, request: PrayerRequest, at: PressPoint): void;
}

/** Tab "all": collapsible cards grouped by list, collapsed by default, expanded while searching. */
export class AllTab {
	/** Paths of the expanded cards; kept while the view is open. */
	private readonly expanded = new Set<string>();
	/** Subjects and container of the last drawing, for expanding or collapsing all. */
	private shown: readonly Subject[] = [];
	private cards_el: HTMLElement | null = null;

	constructor(
		private readonly app: App,
		private readonly settings: () => PluginSettings,
		private readonly hooks: AllHooks,
	) {}

	/** Draw the subjects matching `query`. */
	render(el: HTMLElement, subjects: readonly Subject[], query: string): void {
		const found = subjects.filter((s) => matches_query(search_texts(s), query));
		if (found.length === 0) {
			el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.view.no_matches') });
			return;
		}
		const searching = query.trim() !== '';
		this.shown = found;
		this.cards_el = el;
		// Without a search, configured lists without notes show too, so they can be edited.
		for (const group of group_by_list(found, (s) => s.list, this.settings().prayerLists, !searching)) {
			this.hooks.heading(el, group.list);
			if (group.items.length === 0) el.createDiv({ cls: 'journal-prayer-empty', text: t('prayer.list.empty') });
			for (const subject of group.items) this.render_card(el, subject, searching);
		}
	}

	/** True if every card drawn last is expanded. */
	all_expanded(): boolean {
		return this.shown.every((s) => this.expanded.has(s.file.path));
	}

	/** Expand or collapse all cards drawn last, without redrawing. */
	set_all_expanded(expand: boolean): void {
		for (const s of this.shown) {
			if (expand) this.expanded.add(s.file.path);
			else this.expanded.delete(s.file.path);
		}
		for (const card of Array.from(this.cards_el?.querySelectorAll('.journal-prayer-card.is-collapsible') ?? []))
			card.toggleClass('is-collapsed', !expand);
	}

	/**
	 * Card of tab "all": title and state; tap expands or collapses person, open requests and
	 * requests to ask about. Hold = card menu; tap or hold on a request = its menu.
	 */
	private render_card(el: HTMLElement, subject: Subject, searching: boolean): void {
		const path = subject.file.path;
		const card = el.createDiv({ cls: 'journal-prayer-card is-collapsible' });
		card.toggleClass('is-done', subject.prayed_today);
		card.toggleClass('is-paused', subject.paused);
		card.toggleClass('is-collapsed', !searching && !this.expanded.has(path));
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		head.createSpan({ cls: 'journal-prayer-card-title', text: subject.title });
		head.createSpan({ cls: 'journal-prayer-card-state', text: state_text(subject) });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-chevron' }), 'chevron-down');
		const body = card.createDiv({ cls: 'journal-prayer-card-body' });
		const hold = (at: PressPoint): void => this.hooks.menu(subject, at);
		if (subject.person) render_person(this.app, body, subject.person, hold);
		render_requests(body, subject, (request, at) => this.hooks.request_menu(subject, request, at));
		if (subject.open.length === 0 && subject.asks.length === 0)
			body.createDiv({ cls: 'journal-prayer-empty journal-prayer-detail-none', text: t('prayer.view.no_requests') });
		render_asks(body, subject);
		on_press(
			card,
			() => {
				if (this.expanded.has(path)) this.expanded.delete(path);
				else this.expanded.add(path);
				card.toggleClass('is-collapsed', !this.expanded.has(path));
			},
			hold,
		);
	}
}

/** Texts the search of tab "all" looks at: title, person, open requests and requests to ask. */
function search_texts(subject: Subject): string[] {
	return [subject.title, subject.person?.name ?? '', ...subject.open.map((r) => r.text), ...subject.asks.map((r) => r.text)];
}
