/**
 * Similar entries for a search with few exact hits: a word also counts with another ending
 * ("glaubt" for "glauben") or inside a longer word, and an entry needs only most of the words;
 * filler words are not counted. Taken over from bible-annotating (`src/data/fuzzy_search.ts`),
 * here case- and accent-insensitive and per journal entry.
 */

import { fold } from '../shared/fold';
import { word_terms } from '../shared/text_search';
import type { JournalEntry } from './entry';
import {
	filtered_parts,
	in_range,
	make_snippet,
	merge_ranges,
	query_terms,
	type SearchFilter,
	type SearchHit,
} from './journal_search';

/** Share of the counted search words an entry must contain. */
export const MIN_SCORE = 0.6;
/** Fewer exact hits than this show similar entries below them. */
export const SIMILAR_BELOW = 10;
/** Most similar entries shown. */
export const SIMILAR_LIMIT = 50;

/** Short German filler words that say nothing about an entry (folded: no umlauts). */
const STOP_WORDS = new Set([
	'als', 'am', 'an', 'auch', 'auf', 'aus', 'bei', 'bis', 'da', 'das', 'dass', 'daß', 'de', 'dem', 'den',
	'der', 'des', 'die', 'du', 'durch', 'ein', 'eine', 'einem', 'einen', 'einer', 'eines', 'er', 'es',
	'fur', 'hat', 'ich', 'ihr', 'im', 'in', 'ist', 'ja', 'mit', 'nach', 'nicht', 'noch', 'nun', 'ob',
	'sie', 'so', 'uber', 'um', 'und', 'uns', 'von', 'vor', 'war', 'was', 'wie', 'wir', 'wird', 'zu', 'zum', 'zur',
]);

/** Endings removed for comparing word stems, longest first. */
const ENDINGS = ['est', 'st', 'et', 'en', 'er', 'es', 'em', 'e', 'n', 's', 't'];
/** A stem keeps at least this many letters. */
const MIN_STEM = 3;
/** Only words this long are also searched inside other words (shorter ones match too much). */
const MIN_INSIDE = 4;

const WORD_PATTERN = /[\p{L}\p{N}]+/gu;

/** One counted search word: as typed (folded) and its stem. */
export interface FuzzyWord {
	word: string;
	stem: string;
}

/** An entry found by similarity, with its share of matching search words. */
export interface SimilarHit extends SearchHit {
	score: number;
}

/** Word without one common German ending (at least MIN_STEM letters remain). */
export function word_stem(word: string): string {
	for (const ending of ENDINGS) {
		if (word.endsWith(ending) && word.length - ending.length >= MIN_STEM) return word.slice(0, -ending.length);
	}
	return word;
}

/** Counted words of a search (phrases split into words), without filler words and doubles. */
export function fuzzy_words(query: string): FuzzyWord[] {
	const words = new Map<string, FuzzyWord>();
	for (const term of query_terms(query)) {
		for (const word of term.match(WORD_PATTERN) ?? []) {
			if (STOP_WORDS.has(word) || words.has(word)) continue;
			words.set(word, { word, stem: word_stem(word) });
		}
	}
	return [...words.values()];
}

/** Check whether a (folded) word of the text matches a search word: same stem, or containing it. */
function word_matches(text_word: string, search: FuzzyWord): boolean {
	if (word_stem(text_word) === search.stem) return true;
	if (search.word.length >= MIN_INSIDE && text_word.includes(search.word)) return true;
	return search.stem.length >= MIN_INSIDE && text_word.includes(search.stem);
}

/** Search words found in a text and the ranges of the matching words. */
export function fuzzy_match(text: string, words: readonly FuzzyWord[]): { found: Set<FuzzyWord>; ranges: [number, number][] } {
	const found = new Set<FuzzyWord>();
	const ranges: [number, number][] = [];
	for (const match of text.matchAll(WORD_PATTERN)) {
		const text_word = fold(match[0]);
		const hit = words.filter((search) => word_matches(text_word, search));
		if (hit.length === 0) continue;
		hit.forEach((search) => found.add(search));
		ranges.push([match.index, match.index + match[0].length]);
	}
	return { found, ranges: merge_ranges(ranges) };
}

/** The first marked word of a text as a word term (jump target of a similar hit). */
function first_word(text: string, ranges: readonly [number, number][]): string[] {
	const first = ranges[0];
	return first ? word_terms([fold(text.slice(first[0], first[1]))]) : [];
}

/**
 * Entries in the filter that contain at least MIN_SCORE of the counted search words (in any of
 * the selected sections), except the dates in `skip` (the exact hits). `spread` (entries with all
 * terms, but not close together) come first with score 1, then the others by highest share, then
 * newest; at most `limit` in all. The snippet comes from the section with the most words.
 */
export function similar_entries(
	entries: readonly JournalEntry[],
	filter: SearchFilter,
	skip: ReadonlySet<string>,
	limit = SIMILAR_LIMIT,
	spread: readonly SearchHit[] = [],
): SimilarHit[] {
	const first: SimilarHit[] = spread.filter((h) => !skip.has(h.entry.date)).map((h) => ({ ...h, score: 1 }));
	const taken = new Set([...skip, ...first.map((h) => h.entry.date)]);
	const words = fuzzy_words(filter.query);
	const hits: SimilarHit[] = [];
	for (const entry of words.length > 0 ? entries : []) {
		if (taken.has(entry.date) || !in_range(entry, filter)) continue;
		const found = filtered_parts(entry, filter).map((p) => ({ p, ...fuzzy_match(p.section.text.replace(/\n/g, ' '), words) }));
		const all = new Set(found.flatMap((f) => [...f.found]));
		const score = all.size / words.length;
		if (score < MIN_SCORE) continue;
		const best = found.reduce((a, b) => (b.found.size > a.found.size ? b : a));
		hits.push({ entry, snippet: make_snippet(best.p, best.ranges, first_word(best.p.section.text, best.ranges)), score });
	}
	hits.sort((a, b) => b.score - a.score || (a.entry.date < b.entry.date ? 1 : a.entry.date > b.entry.date ? -1 : 0));
	return [...first, ...hits].slice(0, limit);
}
