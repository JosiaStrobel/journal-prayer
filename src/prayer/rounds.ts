/**
 * Prayer rounds of one list, derived from the prayer log only: a round ends once every member was
 * prayed for in it; the next one starts the following day.
 */

import { add_days, days_between } from '../shared/dates';

/** A note taking part in the round of its list, with all its prayer dates (any order). */
export interface RoundMember {
	key: string;
	dates: readonly string[];
}

/** State of the current round of a list on a given day. */
export interface RoundState {
	/** First day of the current round; null if no member was ever prayed for. */
	start: string | null;
	/** True if every member was prayed for; the next round starts tomorrow. */
	complete: boolean;
	/** Members prayed for in the current round. */
	done: Set<string>;
	/** Members still open in the current round, in input order. */
	open: string[];
	/** Length in days of the last completed round before the current one, or null. */
	previous_days: number | null;
}

/** Fade levels of a tile: 0 = just prayed, `FADE_STEPS - 1` = fully faded. */
export const FADE_STEPS = 5;
/** Fade duration without a completed round, in days. */
export const DEFAULT_FADE_DAYS = 28;
/** Shortest fade duration, in days (short rounds from the old log must not fade everything). */
export const MIN_FADE_DAYS = 7;

/** Sorted unique dates up to `today` (dates from a wrong clock in the future are ignored). */
function clean_dates(dates: readonly string[], today: string): string[] {
	return [...new Set(dates.filter((d) => d <= today))].sort();
}

/** First date ≥ `from` in sorted `dates`, or null. */
function first_from(dates: readonly string[], from: string): string | null {
	return dates.find((d) => d >= from) ?? null;
}

/**
 * Current round of a list on `today`. A round starting on day S counts the members first prayed
 * for on or before S; later members neither block nor change it. Members never prayed for are
 * open in the current round only (their creation date is unknown).
 */
export function round_state(members: readonly RoundMember[], today: string): RoundState {
	const all = members.map((m) => ({ key: m.key, dates: clean_dates(m.dates, today) }));
	const firsts = all.flatMap((m) => m.dates.slice(0, 1)).sort();
	let start = firsts[0] ?? null;
	let previous_days: number | null = null;
	let complete = false;
	while (start !== null) {
		const s = start;
		const required = all.filter((m) => m.dates.length > 0 && m.dates[0]! <= s);
		const reached = required.map((m) => first_from(m.dates, s));
		if (reached.some((d) => d === null)) break;
		const end = (reached as string[]).reduce((a, b) => (a > b ? a : b));
		const next = add_days(end, 1);
		if (next > today) {
			complete = true;
			break;
		}
		previous_days = days_between(s, end) + 1;
		start = next;
	}
	if (all.some((m) => m.dates.length === 0)) complete = false;
	const done = new Set(all.filter((m) => start !== null && first_from(m.dates, start) !== null).map((m) => m.key));
	return { start, complete, done, open: all.filter((m) => !done.has(m.key)).map((m) => m.key), previous_days };
}

/** Days over which a prayed tile fades, from the length of the last completed round. */
export function fade_days(previous_days: number | null): number {
	return previous_days === null ? DEFAULT_FADE_DAYS : Math.max(MIN_FADE_DAYS, previous_days);
}

/** Fade level of a tile last prayed for on `last` (null = never: fully faded). */
export function fade_level(last: string | null, today: string, duration_days: number): number {
	if (last === null) return FADE_STEPS - 1;
	const days = Math.max(0, days_between(last, today));
	return Math.min(FADE_STEPS - 1, Math.floor((days / duration_days) * (FADE_STEPS - 1)));
}

/** Age of a round in a readable unit: today, one day, days (< 2 weeks), weeks (< 2 months), months. */
export interface RoundAge {
	unit: 'today' | 'day' | 'days' | 'weeks' | 'months';
	count: number;
}

/** Readable age of a round that started `days` days ago. */
export function round_age(days: number): RoundAge {
	if (days <= 0) return { unit: 'today', count: 0 };
	if (days === 1) return { unit: 'day', count: 1 };
	if (days < 14) return { unit: 'days', count: days };
	if (days < 60) return { unit: 'weeks', count: Math.floor(days / 7) };
	return { unit: 'months', count: Math.floor(days / 30) };
}
