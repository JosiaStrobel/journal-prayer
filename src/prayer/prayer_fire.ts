import type { PrayerRequest } from './requests';

/** Days of prayer from which the fire reaches the next level (level 1 at the first day). */
export const FIRE_STEPS: readonly number[] = [1, 3, 7, 15, 30, 60, 120];

/** Dates of a request that limit how long it was prayed for. */
type RequestDates = Pick<PrayerRequest, 'created' | 'answered_on' | 'archived_on' | 'ask_on' | 'deadline' | 'prayed_before'>;

/**
 * Days on which the request was prayed for: distinct prayer dates of its note from `created`
 * (without it: from the start) to the earliest of answered, archived, ask, deadline and today,
 * plus `prayed_before` (days before the log, entered by hand).
 */
export function prayer_days(dates: readonly string[], request: RequestDates, today: string): number {
	const ends = [request.answered_on, request.archived_on, request.ask_on, request.deadline, today];
	const end = ends.filter((d): d is string => d !== null).sort()[0]!;
	const start = request.created ?? '';
	return new Set(dates.filter((d) => d >= start && d <= end)).size + request.prayed_before;
}

/** Level of the fire for a number of days: 0 = none, up to `FIRE_STEPS.length`. */
export function fire_level(days: number): number {
	return FIRE_STEPS.filter((step) => days >= step).length;
}

/** Days from which two flames are shown, with the number inside. */
export const FIRE_DOUBLE_FROM_DAYS = 100;

/** Days from which the flame grows linearly. */
const FIRE_LINEAR_FROM_DAYS = 120;
/** Flame size in px at `FIRE_LINEAR_FROM_DAYS`. */
const FIRE_LINEAR_FROM_PX = 34;
/** Linear growth in px per day. */
const FIRE_GROWTH_PX_PER_DAY = 0.1;
/** Factor of the square root, so that both parts meet with the same slope. */
const FIRE_SQRT_PX = 2 * FIRE_GROWTH_PX_PER_DAY * Math.sqrt(FIRE_LINEAR_FROM_DAYS);
/** Size the square root starts from (both parts meet in size). */
const FIRE_BASE_PX = FIRE_LINEAR_FROM_PX - FIRE_SQRT_PX * Math.sqrt(FIRE_LINEAR_FROM_DAYS);

/**
 * Flame size in px for a number of days, 0 = none: square root up to 120 days (fast at first,
 * then slower), linear after that; both meet smoothly (same size and slope).
 */
export function fire_size_px(days: number): number {
	if (days <= 0) return 0;
	const size =
		days < FIRE_LINEAR_FROM_DAYS
			? FIRE_BASE_PX + FIRE_SQRT_PX * Math.sqrt(days)
			: FIRE_LINEAR_FROM_PX + (days - FIRE_LINEAR_FROM_DAYS) * FIRE_GROWTH_PX_PER_DAY;
	return Math.round(size * 10) / 10;
}
