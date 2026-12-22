import { describe, expect, it } from 'vitest';
import type { JournalEntry } from './entry';
import type { SearchFilter } from './journal_search';
import { fuzzy_match, fuzzy_words, similar_entries, word_stem } from './similar_search';

const entry = (date: string, text: string, id = 'thoughts'): JournalEntry => ({ date, sections: [{ id, text }], attachments: [] });
const filter = (f: Partial<SearchFilter>): SearchFilter => ({ query: '', sections: [], from: null, to: null, ...f });

describe('word_stem and fuzzy_words', () => {
	it('removes one ending and keeps short stems', () => {
		expect(word_stem('glauben')).toBe('glaub');
		expect(word_stem('glaubt')).toBe('glaub');
		expect(word_stem('tag')).toBe('tag');
	});

	it('drops filler words (also with umlaut) and doubles, splits phrases', () => {
		expect(fuzzy_words('Danke für "das Haus" haus').map((w) => w.word)).toEqual(['danke', 'haus']);
	});
});

describe('fuzzy_match', () => {
	it('finds other endings and words inside compounds', () => {
		const words = fuzzy_words('glauben Opfer');
		const { found, ranges } = fuzzy_match('Er glaubt an das Schlachtopfer.', words);
		expect(found.size).toBe(2);
		expect(ranges).toEqual([[3, 9], [17, 30]]);
	});

	it('ignores accents and case', () => {
		expect(fuzzy_match('MÜDE', fuzzy_words('mude')).found.size).toBe(1);
	});
});

describe('similar_entries', () => {
	const entries = [
		entry('2026-01-01', 'Ich glaube, Gott sorgt für mich'),
		entry('2026-02-01', 'Gott sorgt'),
		entry('2026-03-01', 'Glauben und Zweifel'),
		entry('2026-04-01', 'Nichts davon', 'dream'),
	];

	it('needs most of the words, sorts by share then newest, skips exact hits', () => {
		const hits = similar_entries(entries, filter({ query: 'glauben gott sorgen' }), new Set(['2026-02-01']));
		expect(hits.map((h) => [h.entry.date, Math.round(h.score * 100)])).toEqual([['2026-01-01', 100]]);
		const two = similar_entries(entries, filter({ query: 'glauben zweifeln' }), new Set());
		expect(two.map((h) => h.entry.date)).toEqual(['2026-03-01']);
		expect(two[0]!.snippet!.marks).toEqual([[0, 7], [12, 19]]);
	});

	it('respects section filter, range and limit; nothing for filler words only', () => {
		expect(similar_entries(entries, filter({ query: 'gott', sections: ['dream'] }), new Set())).toEqual([]);
		expect(similar_entries(entries, filter({ query: 'gott', to: '2026-01-31' }), new Set()).map((h) => h.entry.date)).toEqual(['2026-01-01']);
		expect(similar_entries(entries, filter({ query: 'gott' }), new Set(), 1).map((h) => h.entry.date)).toEqual(['2026-02-01']);
		expect(similar_entries(entries, filter({ query: 'und der' }), new Set())).toEqual([]);
	});

	it('puts spread entries first with score 1, without doubles, within the limit', () => {
		const spread = [{ entry: entries[2]!, snippet: null }];
		const hits = similar_entries(entries, filter({ query: 'glauben gott sorgen' }), new Set(['2026-02-01']), 50, spread);
		expect(hits.map((h) => [h.entry.date, h.score])).toEqual([['2026-03-01', 1], ['2026-01-01', 1]]);
		expect(similar_entries(entries, filter({ query: 'gott' }), new Set(), 1, spread).map((h) => h.entry.date)).toEqual(['2026-03-01']);
		expect(similar_entries(entries, filter({ query: 'gott' }), new Set(['2026-03-01']), 50, spread).map((h) => h.entry.date)).toEqual(['2026-02-01', '2026-01-01']);
	});

	it('keeps the part index of the snippet', () => {
		const two: JournalEntry = { date: '2026-05-01', sections: [{ id: 'dream', text: 'Meer' }, { id: '', text: 'Gott sorgt' }], attachments: [] };
		expect(similar_entries([two], filter({ query: 'gott' }), new Set())[0]!.snippet!.part).toBe(1);
	});
});
