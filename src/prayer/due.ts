import { add_days, add_months, weekday } from '../shared/dates';
import type { Cycle } from './cycle';

/** Days to search ahead for a weekday cycle (one week covers every weekday). */
const WEEK = 7;

/** First date the subject is due again after praying on `last`; null if never prayed (due now). */
export function next_due(cycle: Cycle, last: string | null): string | null {
	if (last === null) return null;
	if (cycle.kind === 'weekdays') {
		for (let n = 1; n <= WEEK; n++) {
			const date = add_days(last, n);
			if (cycle.days.includes(weekday(date))) return date;
		}
		return add_days(last, WEEK);
	}
	if (cycle.unit === 'm') return add_months(last, cycle.count);
	return add_days(last, cycle.unit === 'w' ? 7 * cycle.count : cycle.count);
}

/** True if the subject is due on `today` (missed dates do not pile up). */
export function is_due(cycle: Cycle, last: string | null, today: string): boolean {
	const next = next_due(cycle, last);
	return next === null || next <= today;
}
