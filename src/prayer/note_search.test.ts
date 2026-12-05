import { describe, expect, it } from 'vitest';
import { clean_tag, has_tag, search_notes, type SearchCandidate } from './note_search';

const note = (title: string, tags: string[] = [], aliases: string[] = []): SearchCandidate<string> => ({
	item: title,
	title,
	names: [title, ...aliases],
	tags,
});

const NOTES = [
	note('Anna Muster', ['#person']),
	note('Annahme', ['#idea']),
	note('Ben', ['#Person/Familie'], ['Benjamin']),
	note('Hanna', []),
	note('Annas Garten', ['#persons']),
];

describe('clean_tag', () => {
	it('strips # and whitespace, rejects inner whitespace', () => {
		expect(clean_tag(' #person ')).toBe('person');
		expect(clean_tag('')).toBe('');
		expect(clean_tag('per son')).toBeNull();
	});
});

describe('has_tag', () => {
	it('matches the tag and nested tags, case ignored', () => {
		expect(has_tag(['#Person'], 'person')).toBe(true);
		expect(has_tag(['person/familie'], 'person')).toBe(true);
		expect(has_tag(['#persons'], 'person')).toBe(false);
		expect(has_tag(['#person'], '')).toBe(false);
	});
});

describe('search_notes', () => {
	it('puts tagged notes first, each group by title', () => {
		expect(search_notes(NOTES, 'ann', 'person', 10)).toEqual(['Anna Muster', 'Annahme', 'Annas Garten', 'Hanna']);
	});

	it('finds by alias and keeps the limit', () => {
		expect(search_notes(NOTES, 'benj', 'person', 10)).toEqual(['Ben']);
		expect(search_notes(NOTES, 'ann', 'person', 2)).toEqual(['Anna Muster', 'Annahme']);
	});

	it('lists tagged notes for an empty query, nothing without a tag', () => {
		expect(search_notes(NOTES, ' ', 'person', 10)).toEqual(['Anna Muster', 'Ben']);
		expect(search_notes(NOTES, '', '', 10)).toEqual([]);
	});

	it('sorts by title only when the tag is off', () => {
		expect(search_notes(NOTES, 'ann', '', 10)).toEqual(['Anna Muster', 'Annahme', 'Annas Garten', 'Hanna']);
	});
});
