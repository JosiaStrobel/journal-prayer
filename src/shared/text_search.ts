/**
 * Word-based matching for free text (taken over from moc-tree `src/text_search.ts`): punctuation
 * counts as a word gap, so `"herr mein gott"` finds "Herr, mein Gott"; short words count only as
 * whole words, and terms can be required to stand close together.
 */
import { fold, fold_indexed, type FoldedText } from './fold';

/** Search words of at most this many letters match only whole words (`du` not in `durch`). */
export const SHORT_WORD = 3;
/** Terms count as close if their starts are at most this many words apart. */
export const NEAR_WORDS = 12;

const WORD_CHAR = /[\p{L}\p{N}]/u;
const NON_WORDS = /[^\p{L}\p{N}]+/gu;

/**
 * Fold a text and turn every run of characters other than letters and digits into one space,
 * keeping the map back to the original positions.
 */
export function word_fold(text: string): FoldedText {
	const source = fold_indexed(text);
	let folded = '';
	const start: number[] = [];
	const end: number[] = [];
	let gap = false;
	for (let k = 0; k < source.folded.length; k++) {
		const ch = source.folded[k]!;
		if (WORD_CHAR.test(ch)) {
			if (gap && folded !== '') {
				folded += ' ';
				start.push(source.start[k]!);
				end.push(source.start[k]!);
			}
			gap = false;
			folded += ch;
			start.push(source.start[k]!);
			end.push(source.end[k]!);
		} else gap = true;
	}
	return { folded, start, end };
}

/** Word-folded text only, without the position map (faster for plain matching). */
export function word_folded(text: string): string {
	return word_term(fold(text));
}

/** A folded text or search term with punctuation as single spaces, for comparing with `word_fold`. */
export function word_term(folded: string): string {
	return folded.replace(NON_WORDS, ' ').trim();
}

/** Folded search terms as word terms, without doubles; terms of punctuation only are dropped. */
export function word_terms(terms: readonly string[]): string[] {
	return [...new Set(terms.map(word_term).filter((term) => term !== ''))];
}

/** Start indices of a term in a word-folded text; a short single word only as a whole word. */
export function term_positions(folded: string, term: string): number[] {
	const whole = term.length <= SHORT_WORD && !term.includes(' ');
	const found: number[] = [];
	for (let i = folded.indexOf(term); i >= 0; i = folded.indexOf(term, i + 1)) {
		const after = i + term.length;
		if (whole && ((i > 0 && folded[i - 1] !== ' ') || (after < folded.length && folded[after] !== ' '))) continue;
		found.push(i);
	}
	return found;
}

/**
 * Shortest stretch of a word-folded text holding one position of every term (`positions` per
 * term, each ascending): start of its first and of its last term occurrence, or null if it spans
 * more than NEAR_WORDS words (or there are no terms).
 */
export function near_window(
	folded: string,
	positions: readonly (readonly number[])[],
): { at: number; last: number } | null {
	if (positions.length === 0) return null;
	const hits = positions
		.flatMap((list, term) => list.map((at) => ({ at, term, word: 0 })))
		.sort((a, b) => a.at - b.at);
	// Word number of each hit: spaces before it.
	let words = 0;
	let scanned = 0;
	for (const hit of hits) {
		for (; scanned < hit.at; scanned++) if (folded[scanned] === ' ') words++;
		hit.word = words;
	}
	// Sliding window over the hits until every term is inside.
	const count = new Array<number>(positions.length).fill(0);
	let covered = 0;
	let left = 0;
	let best: { span: number; at: number; last: number } | null = null;
	for (const hit of hits) {
		const before = count[hit.term]!;
		count[hit.term] = before + 1;
		if (before === 0) covered++;
		while (covered === positions.length) {
			const first = hits[left++]!;
			const span = hit.word - first.word;
			if (best === null || span < best.span) best = { span, at: first.at, last: hit.at };
			const rest = count[first.term]! - 1;
			count[first.term] = rest;
			if (rest === 0) covered--;
		}
	}
	return best !== null && best.span <= NEAR_WORDS ? { at: best.at, last: best.last } : null;
}

/** Where terms occur in a text, as ranges in the original text. */
export interface TextHits {
	/** Ranges `[start, end)` of all term occurrences, sorted by start. */
	ranges: [number, number][];
	/** Range from the first to the last term where all stand close, else the earliest occurrence. */
	span: [number, number];
	/** True if every term occurs and they stand close together. */
	near: boolean;
	/** Number of terms that occur at least once. */
	found: number;
}

/** Where the (word) terms occur in `text`, or null if none does. */
export function text_hits(text: string, terms: readonly string[]): TextHits | null {
	const { folded, start, end } = word_fold(text);
	const ranges: [number, number][] = [];
	const in_text: number[][] = [];
	for (const term of terms) {
		const positions = term_positions(folded, term);
		if (positions.length > 0) in_text.push(positions);
		for (const i of positions) ranges.push([start[i]!, end[i + term.length - 1]!]);
	}
	if (ranges.length === 0) return null;
	ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
	const near = in_text.length === terms.length ? near_window(folded, in_text) : null;
	if (near === null) return { ranges, span: ranges[0]!, near: false, found: in_text.length };
	const from = start[near.at]!;
	const last = start[near.last]!;
	let to = from;
	for (const [s, e] of ranges) if (s >= from && s <= last) to = Math.max(to, e);
	return { ranges, span: [from, to], near: true, found: in_text.length };
}
