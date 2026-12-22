/** Events: notes with `event-start` (and optional `event-end`) that group one or more journal days. */

import { add_days, days_between, is_date } from '../shared/dates';
import { format_scalar } from '../shared/yaml_scalar';

/** One event; `end` equals `start` for a one-day event. */
export interface JournalEvent {
	path: string;
	name: string;
	start: string;
	end: string;
}

/** Events longer than this many days are long: only start and end are marked in the calendar. */
export const LONG_EVENT_DAYS = 31;

/** Position of a day in an event: day `n` of `total` (both counted from 1). */
export interface EventDay {
	n: number;
	total: number;
}

/** Date value of a frontmatter field, or null if missing or not a real `YYYY-MM-DD` date. */
function date_value(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const date = value.trim();
	return is_date(date) ? date : null;
}

/** File name of `path` without folder and `.md`. */
function base_name(path: string): string {
	const name = path.slice(path.lastIndexOf('/') + 1);
	return name.endsWith('.md') ? name.slice(0, -3) : name;
}

/**
 * Event of a note from its frontmatter, or null without a valid `event-start`.
 * A missing, invalid or earlier `event-end` makes it a one-day event; the name is `title`, else the file name.
 */
export function parse_event(path: string, frontmatter: Readonly<Record<string, unknown>> | undefined): JournalEvent | null {
	const start = date_value(frontmatter?.['event-start']);
	if (start === null) return null;
	const end = date_value(frontmatter?.['event-end']);
	const title = frontmatter?.title;
	const name = typeof title === 'string' && title.trim() !== '' ? title.trim() : base_name(path);
	return { path, name, start, end: end !== null && end > start ? end : start };
}

/** True if `path` is a note inside the event folder (any depth). */
export function in_event_folder(folder: string, path: string): boolean {
	return folder !== '' && path.startsWith(`${folder}/`) && path.endsWith('.md');
}

/** Number of days of an event (1 for a one-day event). */
export function event_length(event: Readonly<JournalEvent>): number {
	return days_between(event.start, event.end) + 1;
}

/** All dates of an event in ascending order. */
export function event_days(event: Readonly<JournalEvent>): string[] {
	const total = event_length(event);
	return Array.from({ length: total }, (_, i) => add_days(event.start, i));
}

/** Position of `date` in an event, or null if the date lies outside. */
export function event_day(event: Readonly<JournalEvent>, date: string): EventDay | null {
	if (date < event.start || date > event.end) return null;
	return { n: days_between(event.start, date) + 1, total: event_length(event) };
}

/** True for events longer than `LONG_EVENT_DAYS`. */
export function is_long_event(event: Readonly<JournalEvent>): boolean {
	return event_length(event) > LONG_EVENT_DAYS;
}

/** Part of an event inside `from`…`to` (inclusive) as day numbers, e.g. days 45–75 of 120; null if outside. */
export function event_span(event: Readonly<JournalEvent>, from: string, to: string): { first: number; last: number; total: number } | null {
	const start = event.start > from ? event.start : from;
	const end = event.end < to ? event.end : to;
	if (start > end) return null;
	return { first: days_between(event.start, start) + 1, last: days_between(event.start, end) + 1, total: event_length(event) };
}

/** Events containing `date`, sorted by start, then name, then path (overlaps allowed). */
export function events_on<T extends JournalEvent>(events: readonly T[], date: string): T[] {
	return events
		.filter((event) => event.start <= date && date <= event.end)
		.sort((a, b) => compare(a.start, b.start) || compare(a.name, b.name) || compare(a.path, b.path));
}

/** Items (e.g. journal entries) dated inside `event`, ascending by date: the story from its first day. */
export function dated_in_event<T extends { date: string }>(items: readonly T[], event: Readonly<JournalEvent>): T[] {
	return items.filter((item) => item.date >= event.start && item.date <= event.end).sort((a, b) => compare(a.date, b.date));
}

/** Events of the notes in `folder` among `paths`, sorted by start, name and path; others are ignored. */
export function collect_events(
	folder: string,
	paths: Iterable<string>,
	frontmatter: (path: string) => Readonly<Record<string, unknown>> | undefined,
): JournalEvent[] {
	const events: JournalEvent[] = [];
	for (const path of paths) {
		if (!in_event_folder(folder, path)) continue;
		const event = parse_event(path, frontmatter(path));
		if (event) events.push(event);
	}
	return events.sort((a, b) => compare(a.start, b.start) || compare(a.name, b.name) || compare(a.path, b.path));
}

/** True if a change at `path` (note, or a renamed or deleted folder) can affect the events in `folder`. */
export function affects_event_folder(folder: string, path: string): boolean {
	return folder !== '' && (path === folder || path.startsWith(`${folder}/`) || folder.startsWith(`${path}/`));
}

/** File name (without `.md`) for an event called `name`: characters not allowed in links or on any platform removed. */
export function event_file_name(name: string): string {
	const base = name
		.replace(/[\\/:*?"<>|#^[\]]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/^\.+/, '')
		.trim();
	return base === '' ? 'Event' : base;
}

/** Text of a new event note; `title` only if the name differs from the file name. */
export function event_note_text(name: string, file_name: string, start: string, end: string | null): string {
	const lines = ['---'];
	if (name.trim() !== file_name) lines.push(`title: ${format_scalar(name.trim(), '')}`);
	lines.push(`event-start: ${start}`);
	if (end !== null && end > start) lines.push(`event-end: ${end}`);
	lines.push('---', '');
	return lines.join('\n');
}

/** Colors of event bars, as Obsidian's `--color-<name>` variables; no blue or purple (too close to the accent of days with an entry). */
export const EVENT_COLORS = ['orange', 'green', 'cyan', 'pink', 'yellow'] as const;
export type EventColor = (typeof EVENT_COLORS)[number];

/**
 * Color of each event by path, in turn by start (then name and path), so events next to each other in
 * time get different colors; an earlier new event shifts the colors of the later ones.
 */
export function event_colors(events: readonly JournalEvent[]): Map<string, EventColor> {
	const sorted = [...events].sort((a, b) => compare(a.start, b.start) || compare(a.name, b.name) || compare(a.path, b.path));
	return new Map(sorted.map((event, i) => [event.path, EVENT_COLORS[i % EVENT_COLORS.length]!]));
}

/** Calendar marks of a day: bars of short events, edges of long events starting or ending there. */
export interface DayMarks<T extends JournalEvent = JournalEvent> {
	/** Short events containing the day (at most `max_bars`). */
	bars: T[];
	/** Long event starting on the day (left edge of the cell). */
	starts: boolean;
	/** Long event ending on the day (right edge of the cell). */
	ends: boolean;
	/** All events of the day, short ones first: for labels and the field below the day. */
	all: T[];
}

/**
 * Marks of `date`: short events as bars (at most `max_bars`, in `events_on` order), long events only
 * on their first and last day, so they do not color weeks of days.
 */
export function day_marks<T extends JournalEvent>(events: readonly T[], date: string, max_bars = 3): DayMarks<T> {
	const on = events_on(events, date);
	const short = on.filter((event) => !is_long_event(event));
	const long = on.filter((event) => is_long_event(event));
	return {
		bars: short.slice(0, max_bars),
		starts: long.some((event) => event.start === date),
		ends: long.some((event) => event.end === date),
		all: [...short, ...long],
	};
}

/** Long events overlapping `from`…`to` (e.g. a month), sorted by start, name and path. */
export function long_events_in<T extends JournalEvent>(events: readonly T[], from: string, to: string): T[] {
	return events
		.filter((event) => is_long_event(event) && event.start <= to && event.end >= from)
		.sort((a, b) => compare(a.start, b.start) || compare(a.name, b.name) || compare(a.path, b.path));
}

/** Plain string order (stable across locales, like the dates). */
function compare(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}
