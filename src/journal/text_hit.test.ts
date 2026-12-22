import { describe, expect, it } from 'vitest';
import type { SectionDef } from '../settings';
import { mask_line, parse_entry } from './entry';
import { search_entries } from './journal_search';
import { entry_hit_position } from './text_hit';

const DEFS: SectionDef[] = [
	{ id: 'dream', heading: 'Traum', hint: '' },
	{ id: 'thoughts', heading: 'Gedanken', hint: '' },
];

const NOTE = [
	'---',
	'journal-schema: 1',
	'---',
	'Vorab: Gott',
	'## Traum',
	'Ein Wald, ein Licht.',
	'',
	'## Gedanken',
	'Gott ist gut. Viel Arbeit heute, und so weiter und so weiter und so fort.',
	'Und ich rief: „**Herr**, mein',
	'Gott!“ %%Gott sei%% [[Gott sei Dank|Dank]]',
].join('\n');

/** Hit of a query as the search finds it, mapped back to the note. */
function jump(raw: string, query: string) {
	const hit = search_entries([parse_entry('2026-03-01', raw, DEFS)], { query, sections: [], from: null, to: null }).hits[0];
	return hit?.snippet ? entry_hit_position(raw, DEFS, hit.snippet.part, hit.snippet.terms) : null;
}

describe('mask_line', () => {
	it('blanks comments, embeds and link targets, keeping the length', () => {
		const line = 'a %%b%% ![[c.png]] [[d|e]] [f](g) <!--h-->';
		expect(mask_line(line)).toHaveLength(line.length);
		expect(mask_line(line).replace(/\s+/g, ' ')).toBe('a e]] [f ');
	});
});

describe('entry_hit_position', () => {
	it('finds a phrase across lines, punctuation and markup', () => {
		expect(jump(NOTE, '"herr mein gott"')).toEqual({ from: { line: 9, ch: 17 }, to: { line: 10, ch: 4 } });
	});

	it('selects the close stretch in the right part, not comments or link targets', () => {
		expect(jump(NOTE, 'gott sei')).toBeNull();
		expect(jump(NOTE, 'gott dank')).toEqual({ from: { line: 10, ch: 0 }, to: { line: 10, ch: 40 } });
		expect(jump(NOTE, 'licht')).toEqual({ from: { line: 5, ch: 14 }, to: { line: 5, ch: 19 } });
	});

	it('finds text outside the sections by its part index', () => {
		expect(entry_hit_position(NOTE, DEFS, 0, ['gott'])).toEqual({ from: { line: 3, ch: 7 }, to: { line: 3, ch: 11 } });
		expect(entry_hit_position(NOTE, DEFS, 2, ['gott'])).toEqual({ from: { line: 8, ch: 0 }, to: { line: 8, ch: 4 } });
	});

	it('handles CRLF and searches other parts if the note changed', () => {
		const crlf = NOTE.replace(/\n/g, '\r\n');
		expect(entry_hit_position(crlf, DEFS, 1, ['licht'])).toEqual({ from: { line: 5, ch: 14 }, to: { line: 5, ch: 19 } });
		expect(entry_hit_position(NOTE, DEFS, 1, ['arbeit'])).toEqual({ from: { line: 8, ch: 19 }, to: { line: 8, ch: 25 } });
		expect(entry_hit_position(NOTE, DEFS, 7, ['wald'])).toEqual({ from: { line: 5, ch: 4 }, to: { line: 5, ch: 8 } });
	});

	it('falls back to the heading of the part, else null', () => {
		expect(entry_hit_position(NOTE, DEFS, 2, ['fehlt'])).toEqual({ from: { line: 7, ch: 0 }, to: { line: 7, ch: 0 } });
		expect(entry_hit_position(NOTE, DEFS, 0, ['fehlt'])).toBeNull();
		expect(entry_hit_position(NOTE, DEFS, 2, [])).toEqual({ from: { line: 7, ch: 0 }, to: { line: 7, ch: 0 } });
	});
});
