/** Night rule: shortly after midnight a new entry is usually meant for the day before. */

import { add_days, format_date } from '../shared/dates';

/** Hour (local time) before which "today" may still mean yesterday; same as the worklog script. */
export const NIGHT_END_HOUR = 4;

/** Yesterday's date if `now` is before NIGHT_END_HOUR, else null. */
export function night_yesterday(now: Date): string | null {
	return now.getHours() < NIGHT_END_HOUR ? add_days(format_date(now), -1) : null;
}
