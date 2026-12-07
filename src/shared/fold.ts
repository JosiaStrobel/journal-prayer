/** Case- and accent-insensitive text matching. */

/** Lower case without diacritics, for searching (`Müller` → `muller`). */
export function fold(text: string): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Folded text with the range in the original text for each folded character. */
export interface FoldedText {
	folded: string;
	/** `start[k]`/`end[k]`: range of the original character that folded character `k` came from. */
	start: number[];
	end: number[];
}

/** Fold `text` character by character, keeping a map back to the original positions. */
export function fold_indexed(text: string): FoldedText {
	let folded = '';
	const start: number[] = [];
	const end: number[] = [];
	let offset = 0;
	for (const ch of text) {
		const piece = fold(ch);
		// A character that folds to nothing (combining mark) belongs to the one before.
		if (piece === '' && end.length > 0) end[end.length - 1] = offset + ch.length;
		for (let k = 0; k < piece.length; k++) {
			start.push(offset);
			end.push(offset + ch.length);
		}
		folded += piece;
		offset += ch.length;
	}
	return { folded, start, end };
}

/** Words of a search query, folded; empty for a blank query. */
export function query_words(query: string): string[] {
	return fold(query).split(/\s+/).filter((w) => w !== '');
}
