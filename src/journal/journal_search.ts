/** Full-text search in journal entries with filters, snippets and grouping by month. */

import { add_days, add_months } from '../shared/dates';
import { fold, fold_indexed, query_words } from '../shared/fold';
import type { EntrySection, JournalEntry } from './entry';

/** Search settings; empty `sections` = all, `from`/`to` inclusive dates or null. */
export interface SearchFilter {
	query: string;
	sections: readonly string[];
	from: string | null;
	to: string | null;
}

/** Part of a section's text around a match, with the ranges of all query words in it. */
export interface Snippet {
	/** Section the snippet comes from (`''` = outside the known sections). */
	section: string;
	/** Text on one line. */
	text: string;
	/** Ranges `[start, end)` in `text` to highlight, ascending, not overlapping. */
	marks: [number, number][];
	/** True if text was cut before / after the snippet (show "…"). */
	cut_start: boolean;
	cut_end: boolean;
}

/** A matching entry; `snippet` is null for a search without words. */
export interface SearchHit {
	entry: JournalEntry;
	snippet: Snippet | null;
}

/** Entries of one month (`YYYY-MM`). */
export interface MonthGroup<T> {
	month: string;
	items: T[];
}

/** Characters of context before the first match and in total. */
const BEFORE_CHARS = 40;
const SNIPPET_CHARS = 160;

/** All ranges of the words in `text`, case- and accent-insensitive, merged where they overlap. */
export function find_marks(text: string, words: readonly string[]): [number, number][] {
	const { folded, start, end } = fold_indexed(text);
	const ranges: [number, number][] = [];
	for (const word of words) {
		for (let k = folded.indexOf(word); k >= 0; k = folded.indexOf(word, k + 1)) {
			ranges.push([start[k]!, end[k + word.length - 1]!]);
		}
	}
	ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const merged: [number, number][] = [];
	for (const r of ranges) {
		const last = merged[merged.length - 1];
		if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
		else merged.push([r[0], r[1]]);
	}
	return merged;
}

/** Snippet of a section around its first mark. */
function make_snippet(section: EntrySection, marks: readonly [number, number][]): Snippet {
	const text = section.text.replace(/\n/g, ' ');
	const first = marks[0]![0];
	let from = Math.max(0, first - BEFORE_CHARS);
	if (from > 0) {
		const space = text.indexOf(' ', from);
		from = space >= 0 && space < first ? space + 1 : from;
	}
	let to = Math.min(text.length, from + SNIPPET_CHARS);
	if (to < text.length) {
		const space = text.lastIndexOf(' ', to);
		to = space > first ? space : to;
	}
	const inside = marks
		.filter(([s, e]) => s >= from && e <= to)
		.map(([s, e]): [number, number] => [s - from, e - from]);
	return { section: section.id, text: text.slice(from, to), marks: inside, cut_start: from > 0, cut_end: to < text.length };
}

/** True if the entry's date lies in the filter's range. */
function in_range(entry: JournalEntry, filter: SearchFilter): boolean {
	return (filter.from === null || entry.date >= filter.from) && (filter.to === null || entry.date <= filter.to);
}

/**
 * Entries matching the filter, newest first. With words, every word must occur in the selected
 * sections (in any of them); the snippet comes from the first section with the most words.
 * Without words, every entry with one of the selected sections matches.
 */
export function search_entries(entries: readonly JournalEntry[], filter: SearchFilter): SearchHit[] {
	const words = query_words(filter.query);
	const hits: SearchHit[] = [];
	for (const entry of entries) {
		if (!in_range(entry, filter)) continue;
		const sections = entry.sections.filter((s) => filter.sections.length === 0 || filter.sections.includes(s.id));
		if (sections.length === 0) continue;
		if (words.length === 0) {
			hits.push({ entry, snippet: null });
			continue;
		}
		const found = sections.map((s) => ({ s, words: words_in(s.text, words) }));
		if (new Set(found.flatMap((f) => f.words)).size < words.length) continue;
		const best = found.reduce((a, b) => (b.words.length > a.words.length ? b : a));
		hits.push({ entry, snippet: make_snippet(best.s, find_marks(best.s.text, words)) });
	}
	return hits.sort((a, b) => (a.entry.date < b.entry.date ? 1 : a.entry.date > b.entry.date ? -1 : 0));
}

/** The words that occur in `text`. */
function words_in(text: string, words: readonly string[]): string[] {
	const folded = fold(text);
	return words.filter((w) => folded.includes(w));
}

/** Group items by month of their date, keeping their order (consecutive months form one group). */
export function group_by_month<T>(items: readonly T[], date_of: (item: T) => string): MonthGroup<T>[] {
	const groups: MonthGroup<T>[] = [];
	for (const item of items) {
		const month = date_of(item).slice(0, 7);
		const last = groups[groups.length - 1];
		if (last?.month === month) last.items.push(item);
		else groups.push({ month, items: [item] });
	}
	return groups;
}

/** Period of the search: all, the last 30 days, the last 12 months, or a year (`YYYY`). */
export type Period = 'all' | '30d' | '12m' | `${number}`;

/** Date range of a period relative to `today`; null bounds are open. */
export function period_range(period: Period, today: string): { from: string | null; to: string | null } {
	if (period === '30d') return { from: add_days(today, -29), to: today };
	if (period === '12m') return { from: add_days(add_months(today, -12), 1), to: today };
	if (/^\d{4}$/.test(period)) return { from: `${period}-01-01`, to: `${period}-12-31` };
	return { from: null, to: null };
}

/** True for a valid period value (e.g. read from local storage). */
export function is_period(value: unknown): value is Period {
	return value === 'all' || value === '30d' || value === '12m' || (typeof value === 'string' && /^\d{4}$/.test(value));
}

/** Years of the entries, newest first. */
export function entry_years(entries: readonly JournalEntry[]): string[] {
	return [...new Set(entries.map((e) => e.date.slice(0, 4)))].sort().reverse();
}
