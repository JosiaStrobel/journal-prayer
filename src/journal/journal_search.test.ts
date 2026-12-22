import { describe, expect, it } from 'vitest';
import type { JournalEntry } from './entry';
import { custom_bounds, custom_period, entry_years, merge_ranges, query_terms, is_period, period_range, search_entries, type SearchFilter } from './journal_search';

const ENTRIES: JournalEntry[] = [
	{ date: '2026-01-05', sections: [{ id: 'thoughts', text: 'Spaziergang am Fluss' }], attachments: [] },
	{
		date: '2026-02-10',
		sections: [
			{ id: 'dream', text: 'Ein Haus am Meer' },
			{ id: 'prayer', text: '✅ Erhört: Anna – Neue Arbeit\nDanke für das Haus' },
		],
		attachments: [],
	},
	{ date: '2025-12-24', sections: [{ id: 'thoughts', text: 'Weihnachten bei Müllers' }], attachments: [] },
];

const filter = (f: Partial<SearchFilter>): SearchFilter => ({ query: '', sections: [], from: null, to: null, ...f });
const dates = (f: Partial<SearchFilter>): string[] => search_entries(ENTRIES, filter(f)).hits.map((h) => h.entry.date);

describe('merge_ranges', () => {
	it('sorts ranges and joins overlapping ones', () => {
		expect(merge_ranges([[11, 17], [0, 6], [3, 8]])).toEqual([[0, 8], [11, 17]]);
	});
});

describe('search_entries', () => {
	it('lists all entries newest first without a query', () => {
		expect(dates({})).toEqual(['2026-02-10', '2026-01-05', '2025-12-24']);
	});

	it('needs every word, in any selected section', () => {
		expect(dates({ query: 'haus anna' })).toEqual(['2026-02-10']);
		expect(dates({ query: 'haus fluss' })).toEqual([]);
		expect(dates({ query: 'mullers' })).toEqual(['2025-12-24']);
	});

	it('filters by section and date range', () => {
		expect(dates({ query: 'haus', sections: ['dream'] })).toEqual(['2026-02-10']);
		expect(dates({ query: 'anna', sections: ['dream'] })).toEqual([]);
		expect(dates({ sections: ['thoughts'] })).toEqual(['2026-01-05', '2025-12-24']);
		expect(dates({ from: '2026-01-01', to: '2026-01-31' })).toEqual(['2026-01-05']);
	});

	it('takes the snippet from the section with the most words', () => {
		const [hit] = search_entries(ENTRIES, filter({ query: 'haus danke' })).hits;
		expect(hit!.snippet).toEqual({
			section: 'prayer',
			part: 1,
			text: '✅ Erhört: Anna – Neue Arbeit Danke für das Haus',
			marks: [[29, 34], [43, 47]],
			cut_start: false,
			cut_end: false,
			terms: ['haus', 'danke'],
		});
	});

	it('cuts long text around the first match at word boundaries', () => {
		const long = `${'wort '.repeat(30)}Treffer ${'ende '.repeat(40)}`.trim();
		const entry: JournalEntry = { date: '2026-03-01', sections: [{ id: '', text: long }], attachments: [] };
		const snippet = search_entries([entry], filter({ query: 'treffer' })).hits[0]!.snippet!;
		expect(snippet.cut_start).toBe(true);
		expect(snippet.cut_end).toBe(true);
		expect(snippet.text.startsWith('wort')).toBe(true);
		expect(snippet.text.endsWith('ende')).toBe(true);
		const [s, e] = snippet.marks[0]!;
		expect(snippet.text.slice(s, e)).toBe('Treffer');
	});

	it('treats punctuation as a word gap', () => {
		const entry: JournalEntry = { date: '2026-03-01', sections: [{ id: 'thoughts', text: 'Und ich rief: „Herr, mein Gott!“' }], attachments: [] };
		const [hit] = search_entries([entry], filter({ query: '"herr mein gott"' })).hits;
		const [s, e] = hit!.snippet!.marks[0]!;
		expect(hit!.snippet!.text.slice(s, e)).toBe('Herr, mein Gott');
		expect(search_entries([entry], filter({ query: 'gott!' })).hits).toHaveLength(1);
		expect(search_entries([entry], filter({ query: '"…"' })).hits).toHaveLength(1);
	});

	it('matches short words only whole', () => {
		const entries: JournalEntry[] = [
			{ date: '2026-03-01', sections: [{ id: 'thoughts', text: 'Gott wirkt durch seine Gnade.' }], attachments: [] },
			{ date: '2026-03-02', sections: [{ id: 'thoughts', text: 'Gott, sei du mein Schutz.' }], attachments: [] },
		];
		const found = (query: string) => search_entries(entries, filter({ query })).hits.map((h) => h.entry.date);
		expect(found('gott sei du')).toEqual(['2026-03-02']);
		expect(found('gott sein')).toEqual(['2026-03-01']);
	});

	it('prefers terms close together in one section, spread entries go to spread', () => {
		const filler = 'und so weiter '.repeat(10);
		const entries: JournalEntry[] = [
			{ date: '2026-03-01', sections: [{ id: 'thoughts', text: `Gott ist gut. ${filler} Mein Herz singt.` }], attachments: [] },
			{ date: '2026-03-02', sections: [{ id: 'thoughts', text: `Ein Psalm. ${filler} Gott, sei du mein Gott.` }], attachments: [] },
			{ date: '2026-03-03', sections: [{ id: 'dream', text: 'Ein Traum von Gott' }, { id: 'thoughts', text: 'Mein Tag' }], attachments: [] },
		];
		const result = (query: string) => {
			const { hits, spread } = search_entries(entries, filter({ query }));
			return { hits: hits.map((h) => h.entry.date), spread: spread.map((h) => h.entry.date) };
		};
		expect(result('gott mein')).toEqual({ hits: ['2026-03-02'], spread: ['2026-03-03', '2026-03-01'] });
		expect(result('gott herz')).toEqual({ hits: ['2026-03-01'], spread: [] });
		expect(result('traum tag')).toEqual({ hits: ['2026-03-03'], spread: [] });
	});

	it('puts the snippet where the terms stand close and keeps the part index', () => {
		const text = `Gott ${'wort '.repeat(40)}Gott, sei du mein Gott.`;
		const entry: JournalEntry = {
			date: '2026-03-01',
			sections: [{ id: '', text: 'Vorwort' }, { id: 'dream', text: 'Gott' }, { id: '', text }],
			attachments: [],
		};
		const snippet = search_entries([entry], filter({ query: 'gott sei' })).hits[0]!.snippet!;
		expect(snippet.part).toBe(2);
		expect(snippet.cut_start).toBe(true);
		expect(snippet.marks.map(([s, e]) => snippet.text.slice(s, e))).toEqual(['Gott', 'sei', 'Gott']);
	});
});


describe('custom periods', () => {
	it('builds a day or a sorted range', () => {
		expect(custom_period('2023-12-24', null)).toBe('2023-12-24');
		expect(custom_period('2023-12-24', '2023-12-24')).toBe('2023-12-24');
		expect(custom_period('2026-08-03', '2026-08-17')).toBe('2026-08-03..2026-08-17');
		expect(custom_period('2026-08-17', '2026-08-03')).toBe('2026-08-03..2026-08-17');
	});

	it('reads the bounds back and rejects invalid values', () => {
		expect(custom_bounds('2023-12-24')).toEqual({ from: '2023-12-24', to: '2023-12-24' });
		expect(custom_bounds('2026-08-03..2026-08-17')).toEqual({ from: '2026-08-03', to: '2026-08-17' });
		expect(custom_bounds('2026-08-17..2026-08-03')).toBeNull();
		expect(custom_bounds('2026-02-30')).toBeNull();
		expect(custom_bounds('2026-08-03..2026-08-17..2026-09-01')).toBeNull();
		expect(custom_bounds('2025')).toBeNull();
		expect(custom_bounds('all')).toBeNull();
	});

	it('is a valid period with its own range', () => {
		expect(is_period('2023-12-24')).toBe(true);
		expect(is_period('2026-08-03..2026-08-17')).toBe(true);
		expect(is_period('2026-13-01')).toBe(false);
		expect(period_range('2023-12-24', '2026-12-07')).toEqual({ from: '2023-12-24', to: '2023-12-24' });
		expect(period_range('2026-08-03..2026-08-17', '2026-12-07')).toEqual({ from: '2026-08-03', to: '2026-08-17' });
	});
});

describe('period_range', () => {
	it('maps periods to inclusive date ranges', () => {
		expect(period_range('all', '2026-12-07')).toEqual({ from: null, to: null });
		expect(period_range('30d', '2026-12-07')).toEqual({ from: '2026-11-08', to: '2026-12-07' });
		expect(period_range('12m', '2026-12-07')).toEqual({ from: '2025-12-08', to: '2026-12-07' });
		expect(period_range('2025', '2026-12-07')).toEqual({ from: '2025-01-01', to: '2025-12-31' });
	});

	it('validates stored values and lists years', () => {
		expect([is_period('12m'), is_period('2024'), is_period('7d'), is_period(2024)]).toEqual([true, true, false, false]);
		expect(entry_years(ENTRIES)).toEqual(['2026', '2025']);
	});
});

describe('query_terms and phrases', () => {
	it('parses words and quoted phrases', () => {
		expect(query_terms('Haus  "Neue   Arbeit" „offen')).toEqual(['haus', 'neue arbeit', 'offen']);
	});

	it('matches a phrase across line breaks and punctuation, not across sections', () => {
		expect(dates({ query: '"anna neue"' })).toEqual(['2026-02-10']);
		expect(dates({ query: '"haus anna"' })).toEqual([]);
		expect(dates({ query: '"arbeit danke"' })).toEqual(['2026-02-10']);
		expect(dates({ query: '"am meer"' })).toEqual(['2026-02-10']);
	});
});
