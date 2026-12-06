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
		// While searching all cards are expanded, so the button is not needed.
		const update = searching ? () => {} : this.render_toggle_all(el, found);
		for (const group of group_by_list(found, (s) => s.list, this.settings().prayerLists)) {
			this.hooks.heading(el, group.list);
			for (const subject of group.items) this.render_card(el, subject, searching, update);
		}
	}

	/**
	 * Button above the cards: expand all if any card is collapsed, otherwise collapse all.
	 * Returns a function that updates its icon and label after a single card was toggled.
	 */
	private render_toggle_all(el: HTMLElement, found: readonly Subject[]): () => void {
		const bar = el.createDiv({ cls: 'journal-prayer-all-bar' });
		const button = bar.createEl('button', { cls: 'journal-prayer-action' });
		const icon = button.createSpan({ cls: 'journal-prayer-action-icon' });
		const label = button.createSpan();
		const all_expanded = (): boolean => found.every((s) => this.expanded.has(s.file.path));
		const update = (): void => {
			const expanded = all_expanded();
			setIcon(icon, expanded ? 'chevrons-down-up' : 'chevrons-up-down');
			label.setText(t(expanded ? 'prayer.view.collapse_all' : 'prayer.view.expand_all'));
		};
		button.addEventListener('click', () => {
			const expand = !all_expanded();
			for (const s of found) {
				if (expand) this.expanded.add(s.file.path);
				else this.expanded.delete(s.file.path);
			}
			for (const card of Array.from(el.querySelectorAll('.journal-prayer-card.is-collapsible')))
				card.toggleClass('is-collapsed', !expand);
			update();
		});
		update();
		return update;
	}

	/**
	 * Card of tab "all": title and state; tap expands or collapses person, open requests and
	 * requests to ask about. Hold = card menu; tap or hold on a request = its menu.
	 */
	private render_card(el: HTMLElement, subject: Subject, searching: boolean, on_toggle: () => void): void {
		const path = subject.file.path;
		const card = el.createDiv({ cls: 'journal-prayer-card is-collapsible' });
		card.toggleClass('is-done', subject.prayed_today);
		card.toggleClass('is-paused', subject.paused);
		card.toggleClass('is-collapsed', !searching && !this.expanded.has(path));
		const head = card.createDiv({ cls: 'journal-prayer-card-head' });
		setIcon(head.createSpan({ cls: 'journal-prayer-card-check' }), subject.prayed_today ? 'check-circle-2' : 'circle');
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
				on_toggle();
			},
			hold,
		);
	}
}

/** Texts the search of tab "all" looks at: title, person, open requests and requests to ask. */
function search_texts(subject: Subject): string[] {
	return [subject.title, subject.person?.name ?? '', ...subject.open.map((r) => r.text), ...subject.asks.map((r) => r.text)];
}
