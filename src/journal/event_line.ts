/** Links to the events of a day, shown before the day logs in the line under the journal title. */

import { t } from '../i18n';
import { event_icon } from '../views/icons';
import { event_day, type JournalEvent } from './events';
import type { LineLink } from './log_line';

/** One link per event containing `date`; multi-day events with "Day n/m". */
export function event_line_links(events: readonly JournalEvent[], date: string): LineLink[] {
	const icon = event_icon();
	return events.map((event) => {
		const day = event_day(event, date);
		return {
			text: event.name,
			path: event.path,
			icon,
			cls: 'is-event',
			note: day && day.total > 1 ? t('events.day', { n: day.n, total: day.total }) : undefined,
			aria: t('events.open'),
		};
	});
}
