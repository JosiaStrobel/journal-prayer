import type { PrayerRequest } from './requests';

/** Days of prayer from which the fire reaches the next level (level 1 at the first day). */
export const FIRE_STEPS: readonly number[] = [1, 3, 7, 15, 30, 60];

/** Dates of a request that limit how long it was prayed for. */
type RequestDates = Pick<PrayerRequest, 'created' | 'answered_on' | 'archived_on' | 'ask_on' | 'deadline'>;

/**
 * Days on which the request was prayed for: distinct prayer dates of its note from `created`
 * (without it: from the start) to the earliest of answered, archived, ask, deadline and today.
 */
export function prayer_days(dates: readonly string[], request: RequestDates, today: string): number {
	const ends = [request.answered_on, request.archived_on, request.ask_on, request.deadline, today];
	const end = ends.filter((d): d is string => d !== null).sort()[0]!;
	const start = request.created ?? '';
	return new Set(dates.filter((d) => d >= start && d <= end)).size;
}

/** Level of the fire for a number of days: 0 = none, up to `FIRE_STEPS.length`. */
export function fire_level(days: number): number {
	return FIRE_STEPS.filter((step) => days >= step).length;
}
