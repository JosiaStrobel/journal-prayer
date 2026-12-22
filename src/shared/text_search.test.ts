import { describe, expect, it } from 'vitest';
import { NEAR_WORDS, near_window, term_positions, text_hits, word_fold, word_folded, word_terms } from './text_search';

describe('word_fold', () => {
	it('turns punctuation runs into one space and maps back to the original', () => {
		const { folded, start, end } = word_fold('„Herr, mein Gott!“ – Ü');
		expect(folded).toBe('herr mein gott u');
		const i = folded.indexOf('mein');
		expect('„Herr, mein Gott!“ – Ü'.slice(start[i], end[i + 3])).toBe('mein');
	});

	it('gives the same text as word_folded', () => {
		const text = '**Glaube**, ==Hoffnung== und [[Liebe]]!';
		expect(word_fold(text).folded).toBe(word_folded(text));
		expect(word_folded(text)).toBe('glaube hoffnung und liebe');
	});
});

describe('word_terms', () => {
	it('drops punctuation, doubles and empty terms', () => {
		expect(word_terms(['gott!', 'herr, mein gott', 'gott', '…'])).toEqual(['gott', 'herr mein gott']);
	});
});

describe('term_positions', () => {
	it('finds long words inside words, short ones only whole', () => {
		expect(term_positions('gottes wort', 'gott')).toEqual([0]);
		expect(term_positions('durch du dudu', 'du')).toEqual([6]);
		expect(term_positions('du', 'du')).toEqual([0]);
		expect(term_positions('seine sei', 'sei')).toEqual([6]);
		expect(term_positions('herr mein gott', 'mein go')).toEqual([5]);
	});
});

describe('near_window', () => {
	it('returns the closest stretch holding every term', () => {
		const folded = 'gott a b c d e f g h i j k l m n o mein gott sei';
		const pos = (term: string) => term_positions(folded, term);
		expect(near_window(folded, [pos('gott'), pos('mein'), pos('sei')])).toEqual({
			at: folded.indexOf('mein'),
			last: folded.indexOf('sei'),
		});
		expect(near_window(folded, [pos('gott')])).toEqual({ at: 0, last: 0 });
		expect(near_window(folded, [])).toBeNull();
	});

	it('is null if the terms stand too far apart', () => {
		const words = (n: number) => 'x '.repeat(n);
		expect(near_window(`gott ${words(NEAR_WORDS - 1)}mein`, [[0], [5 + 2 * (NEAR_WORDS - 1)]])?.at).toBe(0);
		expect(near_window(`gott ${words(NEAR_WORDS)}mein`, [[0], [5 + 2 * NEAR_WORDS]])).toBeNull();
	});
});

describe('text_hits', () => {
	it('marks every term in the original text', () => {
		expect(text_hits('Der Glaube wächst durch Hören.', ['glaube', 'horen'])).toEqual({
			ranges: [[4, 10], [24, 29]],
			span: [4, 29],
			near: true,
			found: 2,
		});
	});

	it('finds phrases across punctuation', () => {
		const text = 'Und er sprach: Herr, mein Gott!';
		const hits = text_hits(text, ['herr mein gott']);
		expect(text.slice(...hits!.span)).toBe('Herr, mein Gott');
	});

	it('spans the close stretch and matches short words only whole', () => {
		const text = `Gott ${'wort '.repeat(40)}Gott, sei du mein Gott durch alles.`;
		const hits = text_hits(text, ['gott', 'sei', 'du', 'mein'])!;
		expect(hits.near).toBe(true);
		expect(text.slice(...hits.span)).toBe('Gott, sei du mein');
		expect(hits.ranges.map(([s, e]) => text.slice(s, e))).toEqual(['Gott', 'Gott', 'sei', 'du', 'mein', 'Gott']);
	});

	it('falls back to the earliest occurrence if terms are spread or missing', () => {
		const spread = `Gott ${'wort '.repeat(20)}Herz`;
		expect(text_hits(spread, ['gott', 'herz'])).toMatchObject({ span: [0, 4], near: false, found: 2 });
		expect(text_hits('Herz und Gott', ['gott', 'gnade'])).toMatchObject({ span: [9, 13], near: false, found: 1 });
		expect(text_hits('Nichts', ['glaube'])).toBeNull();
	});
});
