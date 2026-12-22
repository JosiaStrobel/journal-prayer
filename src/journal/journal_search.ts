/** Full-text search in journal entries with filters and snippets. */

import { add_days, add_months, is_date } from '../shared/dates';
import { fold } from '../shared/fold';
import { near_window, term_positions, text_hits, word_folded, word_terms } from '../shared/text_search';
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
	/** Index of that part in `JournalEntry.sections` (several parts can have the id `''`). */
	part: number;
	/** Text on one line. */
	text: string;
	/** Ranges `[start, end)` in `text` to highlight, ascending, not overlapping. */
	marks: [number, number][];
	/** True if text was cut before / after the snippet (show "…"). */
	cut_start: boolean;
	cut_end: boolean;
	/** Word terms that find the hit in the part's lines: the query terms, or the first marked word. */
	terms: string[];
}

/** A matching entry; `snippet` is null for a search without words. */
export interface SearchHit {
	entry: JournalEntry;
	snippet: Snippet | null;
}

/**
 * Result of a search: `hits` are the entries with the terms close together in one section, or,
 * if there are none, those with the terms anywhere. `spread` holds the latter in the first case
 * (shown as similar entries), else it is empty.
 */
export interface SearchResult {
	hits: SearchHit[];
	spread: SearchHit[];
}

/** A part of an entry with its index in `JournalEntry.sections`. */
export interface EntryPart {
	section: EntrySection;
	part: number;
}

/** Characters of context before the first match and in total. */
const BEFORE_CHARS = 40;
const SNIPPET_CHARS = 160;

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

/**
 * Snippet of a part around `first` (default: its first mark); `marks` are ranges in the part's
 * text, those inside the snippet are kept and merged. `terms` find the hit for jumping there.
 */
export function make_snippet(
	{ section, part }: EntryPart,
	marks: readonly [number, number][],
	terms: readonly string[],
	first = marks[0]?.[0] ?? 0,
): Snippet {
	const text = one_line(section.text);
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
	return {
		section: section.id,
		part,
		text: text.slice(from, to),
		marks: merge_ranges(inside),
		cut_start: from > 0,
		cut_end: to < text.length,
		terms: [...terms],
	};
}

/** True if the entry's date lies in the filter's range. */
export function in_range(entry: JournalEntry, filter: SearchFilter): boolean {
	return (filter.from === null || entry.date >= filter.from) && (filter.to === null || entry.date <= filter.to);
}

/** Parts of an entry the filter searches in. */
export function filtered_parts(entry: JournalEntry, filter: SearchFilter): EntryPart[] {
	return entry.sections
		.map((section, part) => ({ section, part }))
		.filter(({ section }) => filter.sections.length === 0 || filter.sections.includes(section.id));
}

/** How the terms occur in an entry: close together in one part, spread, or not all of them. */
interface EntryFit {
	near: boolean;
	/** Part for the snippet: the first with the terms close, else the first with the most terms. */
	best: EntryPart;
}

/** Fit of an entry for the (word) terms, or null if a term is missing in all parts. */
function entry_fit(parts: readonly EntryPart[], terms: readonly string[]): EntryFit | null {
	const found = new Set<string>();
	let best: { p: EntryPart; count: number } | null = null;
	for (const p of parts) {
		const folded = word_folded(one_line(p.section.text));
		const positions = terms.map((term) => term_positions(folded, term));
		const present = terms.filter((_, k) => positions[k]!.length > 0);
		if (present.length === 0) continue;
		present.forEach((term) => found.add(term));
		if (present.length === terms.length && near_window(folded, positions) !== null) return { near: true, best: p };
		if (best === null || present.length > best.count) best = { p, count: present.length };
	}
	return best !== null && found.size === terms.length ? { near: false, best: best.p } : null;
}

/** Hit with a snippet where the terms stand close in the part (else at the earliest term). */
function term_hit(entry: JournalEntry, best: EntryPart, terms: readonly string[]): SearchHit {
	const hits = text_hits(one_line(best.section.text), terms);
	return { entry, snippet: make_snippet(best, hits?.ranges ?? [], terms, hits?.span[0]) };
}

/**
 * Entries matching the filter, newest first. With terms (words or phrases; punctuation counts as a
 * word gap, short words only whole), every term must occur in the selected sections; entries with
 * all terms close together in one section come first (see `SearchResult`). Without words, every
 * entry with one of the selected sections matches.
 */
export function search_entries(entries: readonly JournalEntry[], filter: SearchFilter): SearchResult {
	const terms = word_terms(query_terms(filter.query));
	const near: SearchHit[] = [];
	const spread: SearchHit[] = [];
	for (const entry of entries) {
		if (!in_range(entry, filter)) continue;
		const parts = filtered_parts(entry, filter);
		if (parts.length === 0) continue;
		if (terms.length === 0) {
			near.push({ entry, snippet: null });
			continue;
		}
		const fit = entry_fit(parts, terms);
		if (fit) (fit.near ? near : spread).push(term_hit(entry, fit.best, terms));
	}
	const hits = near.length > 0 ? near : spread;
	return { hits: sort_newest(hits), spread: near.length > 0 ? sort_newest(spread) : [] };
}

/** Hits sorted newest first. */
export function sort_newest<T extends SearchHit>(hits: T[]): T[] {
	return hits.sort((a, b) => (a.entry.date < b.entry.date ? 1 : a.entry.date > b.entry.date ? -1 : 0));
}

/** Section text on one line (same length), so phrases match across line breaks. */
function one_line(text: string): string {
	return text.replace(/\n/g, ' ');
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
