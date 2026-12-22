/** Journal entries of an event, shown in its note: period, number of entries and entry cards. */

import { t } from '../i18n';
import { short_date } from '../views/date_text';
import { attachment_kinds, entry_preview, type JournalEntry, section_ids } from './entry';
import { render_entry_card, type CardContext } from './entry_card';
import { event_length, type JournalEvent } from './events';

/** Class of the box (also for own CSS snippets). */
export const EVENT_ENTRIES_CLASS = 'journal-prayer-event-entries';

/** Fill `box` with the period and the cards of `entries`; redraws only if something shown changed. */
export function fill_event_entries(
	box: HTMLElement,
	event: Readonly<JournalEvent>,
	entries: readonly JournalEntry[],
	ctx: CardContext,
): void {
	const key = [
		event.start,
		event.end,
		ctx.sections.map((s) => `${s.id}:${s.heading}`).join(','),
		...entries.map((e) => [e.date, section_ids(e).join(','), attachment_kinds(e).join(','), entry_preview(e)].join('|')),
	].join('\n');
	if (box.dataset.key === key) return;
	box.dataset.key = key;
	box.empty();
	const days = event_length(event);
	const head = box.createDiv({ cls: 'journal-prayer-event-head' });
	const period = days > 1 ? `${short_date(event.start)} – ${short_date(event.end)}` : short_date(event.start);
	head.createSpan({ cls: 'journal-prayer-event-period', text: period });
	if (days > 1) head.createSpan({ text: t('events.days', { n: days }) });
	head.createSpan({
		text: entries.length === 1 ? t('events.entries_one') : t('events.entries', { n: entries.length }),
	});
	if (entries.length === 0) {
		box.createDiv({ cls: 'journal-prayer-event-empty', text: t('events.no_entries') });
		return;
	}
	for (const entry of entries) render_entry_card(box, entry, ctx);
}
