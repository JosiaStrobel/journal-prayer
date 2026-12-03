import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, new_section_id, parse_sections, parse_settings } from './settings';

describe('parse_settings', () => {
	it('returns defaults for missing data', () => {
		expect(parse_settings(null)).toEqual(DEFAULT_SETTINGS);
	});

	it('cleans the journal folder and rejects empty ones', () => {
		expect(parse_settings({ journalFolder: ' /Tagebuch/ ' }).journalFolder).toBe('Tagebuch');
		expect(parse_settings({ journalFolder: ' / ' }).journalFolder).toBe('Journal');
		expect(parse_settings({ journalFolder: 3 }).journalFolder).toBe('Journal');
	});

	it('does not share the default section objects', () => {
		const settings = parse_settings(null);
		settings.sections[0]!.heading = 'X';
		expect(DEFAULT_SETTINGS.sections[0]!.heading).toBe('Traum');
	});
});

describe('parse_sections', () => {
	it('falls back to defaults for non-arrays and keeps an empty list', () => {
		expect(parse_sections('x')).toEqual(DEFAULT_SETTINGS.sections);
		expect(parse_sections([])).toEqual([]);
	});

	it('drops invalid entries and duplicates', () => {
		const raw = [
			{ id: 'dream', heading: ' Traum ', hint: 'a\nb' },
			{ id: 'dream', heading: 'Other' },
			{ id: 'x', heading: 'Traum' },
			{ id: 'Bad Id', heading: 'Y' },
			{ id: 'empty', heading: '  ' },
			{ id: 'no-hint', heading: 'Z', hint: 5 },
			null,
		];
		expect(parse_sections(raw)).toEqual([
			{ id: 'dream', heading: 'Traum', hint: 'a b' },
			{ id: 'no-hint', heading: 'Z', hint: '' },
		]);
	});
});

describe('new_section_id', () => {
	it('returns the first unused id', () => {
		expect(new_section_id([{ id: 'section-1', heading: 'A', hint: '' }])).toBe('section-2');
	});
});
