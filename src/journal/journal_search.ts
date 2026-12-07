/** Full-text search in journal entries with filters and snippets. */

import { add_days, add_months, is_date } from '../shared/dates';
import { fold, fold_indexed } from '../shared/fold';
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
	return merge_ranges(ranges);
}

/** Sort ranges and join overlapping ones, for highlighting. */
export function merge_ranges(ranges: readonly [number, number][]): [number, number][] {
	const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const merged: [number, number][] = [];
	for (const r of sorted) {
		const last = merged[merged.length - 1];
		if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
		else merged.push([r[0], r[1]]);
	}
	return merged;
}

/**
 * Folded search terms: words, and quoted phrases (closing quote optional, so typing does not
 * jump around) with single spaces between their words.
 */
export function query_terms(query: string): string[] {
	const terms: string[] = [];
	for (const match of query.matchAll(/["„“”]([^"„“”]*)["„“”]?|(\S+)/g)) {
		const term = fold(match[1] ?? match[2] ?? '').trim().replace(/\s+/g, ' ');
		if (term !== '' && !terms.includes(term)) terms.push(term);
	}
	return terms;
}

/** Snippet of a section around its first mark. */
export function make_snippet(section: EntrySection, marks: readonly [number, number][]): Snippet {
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
export function in_range(entry: JournalEntry, filter: SearchFilter): boolean {
	return (filter.from === null || entry.date >= filter.from) && (filter.to === null || entry.date <= filter.to);
}

/** Sections of an entry the filter searches in. */
export function filtered_sections(entry: JournalEntry, filter: SearchFilter): EntrySection[] {
	return entry.sections.filter((s) => filter.sections.length === 0 || filter.sections.includes(s.id));
}

/**
 * Entries matching the filter, newest first. With terms (words or phrases), every term must occur
 * in the selected sections (in any of them); the snippet comes from the first section with the most terms.
 * Without words, every entry with one of the selected sections matches.
 */
export function search_entries(entries: readonly JournalEntry[], filter: SearchFilter): SearchHit[] {
	const words = query_terms(filter.query);
	const hits: SearchHit[] = [];
	for (const entry of entries) {
		if (!in_range(entry, filter)) continue;
		const sections = filtered_sections(entry, filter);
		if (sections.length === 0) continue;
		if (words.length === 0) {
			hits.push({ entry, snippet: null });
			continue;
		}
		const found = sections.map((s) => ({ s, words: words_in(s.text, words) }));
		if (new Set(found.flatMap((f) => f.words)).size < words.length) continue;
		const best = found.reduce((a, b) => (b.words.length > a.words.length ? b : a));
		hits.push({ entry, snippet: make_snippet(best.s, find_marks(one_line(best.s.text), words)) });
	}
	return hits.sort((a, b) => (a.entry.date < b.entry.date ? 1 : a.entry.date > b.entry.date ? -1 : 0));
}

/** Section text on one line (same length), so phrases match across line breaks. */
function one_line(text: string): string {
	return text.replace(/\n/g, ' ');
}

/** The terms that occur in `text`. */
function words_in(text: string, words: readonly string[]): string[] {
	const folded = fold(one_line(text));
	return words.filter((w) => folded.includes(w));
}


/**
 * Period of the search: all, the last 30 days, the last 12 months, a year (`YYYY`), a day
 * (`YYYY-MM-DD`) or a custom range (`YYYY-MM-DD..YYYY-MM-DD`).
 */
export type Period = 'all' | '30d' | '12m' | `${number}` | `${number}-${number}-${number}` | `${string}..${string}`;

/** Bounds of a custom period (a day has `to` = `from`), or null for the other periods. */
export function custom_bounds(period: string): { from: string; to: string } | null {
	const parts = period.split('..');
	const from = parts[0] ?? '';
	const to = parts[1] ?? from;
	if (parts.length > 2 || !is_date(from) || !is_date(to) || to < from) return null;
	return { from, to };
}

/** Custom period of a day or a range (bounds in any order; equal bounds = the day). */
export function custom_period(from: string, to: string | null): Period {
	const [a, b] = to === null || to === from ? [from, from] : to < from ? [to, from] : [from, to];
	return (a === b ? a : `${a}..${b}`) as Period;
}

/** Date range of a period relative to `today`; null bounds are open. */
export function period_range(period: Period, today: string): { from: string | null; to: string | null } {
	if (period === '30d') return { from: add_days(today, -29), to: today };
	if (period === '12m') return { from: add_days(add_months(today, -12), 1), to: today };
	if (/^\d{4}$/.test(period)) return { from: `${period}-01-01`, to: `${period}-12-31` };
	return custom_bounds(period) ?? { from: null, to: null };
}

/** True for a valid period value (e.g. read from local storage). */
export function is_period(value: unknown): value is Period {
	if (typeof value !== 'string') return false;
	return value === 'all' || value === '30d' || value === '12m' || /^\d{4}$/.test(value) || custom_bounds(value) !== null;
}

/** Years of the entries, newest first. */
export function entry_years(entries: readonly JournalEntry[]): string[] {
	return [...new Set(entries.map((e) => e.date.slice(0, 4)))].sort().reverse();
}
