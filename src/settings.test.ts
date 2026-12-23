import { describe, expect, it } from 'vitest';
import {
	DEFAULT_SETTINGS,
	default_settings,
	new_section_id,
	parse_day_logs,
	parse_names,
	parse_sections,
	parse_settings,
} from './settings';

describe('parse_settings', () => {
	it('returns defaults for missing data', () => {
		expect(parse_settings(null)).toEqual(DEFAULT_SETTINGS);
	});

	it('cleans the journal folder and rejects empty ones', () => {
		expect(parse_settings({ journalFolder: ' /Tagebuch/ ' }).journalFolder).toBe('Tagebuch');
		expect(parse_settings({ journalFolder: ' / ' }).journalFolder).toBe('Journal');
		expect(parse_settings({ journalFolder: 3 }).journalFolder).toBe('Journal');
	});

	it('cleans the event folder and rejects empty ones', () => {
		expect(parse_settings({ eventFolder: ' /Tagebuch/Events/ ' }).eventFolder).toBe('Tagebuch/Events');
		expect(parse_settings({ eventFolder: '' }).eventFolder).toBe('Journal/events');
		expect(parse_settings({ eventFolder: null }).eventFolder).toBe('Journal/events');
	});

	it('validates the AI settings', () => {
		expect(parse_settings({ aiFolder: ' /ki/ ', aiFormatFile: true })).toMatchObject({ aiFolder: 'ki', aiFormatFile: true });
		expect(parse_settings({ aiFolder: ' ', aiFormatFile: 'yes' })).toMatchObject({ aiFolder: '.ai-context', aiFormatFile: false });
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

describe('prayer settings', () => {
	it('shows the round age by default and drops the old default cycle', () => {
		expect(parse_settings({}).showRoundAge).toBe(true);
		expect(parse_settings({ showRoundAge: false }).showRoundAge).toBe(false);
		expect('prayerCycle' in parse_settings({ schemaVersion: 1, prayerCycle: '2w' })).toBe(false);
	});

	it('cleans folder and MOC note paths', () => {
		const settings = parse_settings({ prayerFolder: ' /' , prayerMocNote: ' /prayer/Gebet.md ' });
		expect(settings.prayerFolder).toBe('prayer');
		expect(settings.prayerMocNote).toBe('prayer/Gebet.md');
	});

	it('cleans the person tag; empty turns it off, inner spaces are invalid', () => {
		expect(parse_settings({}).dateFormat).toBe('dd DD.MM.YY');
		expect(parse_settings({ dateFormat: ' ddd D.M.YYYY ' }).dateFormat).toBe('ddd D.M.YYYY');
		expect(parse_settings({ dateFormat: ' ' }).dateFormat).toBe('dd DD.MM.YY');
		expect(parse_settings({}).showOnThisDay).toBe(false);
		expect(parse_settings({ showOnThisDay: true }).showOnThisDay).toBe(true);
		expect(parse_settings({ showOnThisDay: 'yes' }).showOnThisDay).toBe(false);
		expect(parse_settings({}).hideJournalProperties).toBe(true);
		expect(parse_settings({ hideJournalProperties: false }).hideJournalProperties).toBe(false);
		expect(parse_settings({ hideJournalProperties: 'no' }).hideJournalProperties).toBe(true);
		expect(parse_settings({}).titleFormat).toBe('dddd, D. MMMM YYYY');
		expect(parse_settings({ titleFormat: ' ' }).titleFormat).toBe('dddd, D. MMMM YYYY');
		expect(parse_settings({ titleFormat: 'dddd LL' }).titleFormat).toBe('dddd LL');
		expect(parse_settings({}).journalNoteStyle).toBe('default');
		expect(parse_settings({ journalNoteStyle: 'parchment' }).journalNoteStyle).toBe('parchment');
		expect(parse_settings({ journalNoteStyle: 'paper' }).journalNoteStyle).toBe('default');
		expect(parse_settings({}).personTag).toBe('person');
		expect(parse_settings({ personTag: ' #Leute ' }).personTag).toBe('Leute');
		expect(parse_settings({ personTag: '' }).personTag).toBe('');
		expect(parse_settings({ personTag: 'per son' }).personTag).toBe('person');
		expect(parse_settings({}).prayerTitle).toBe('Gebet: {name}');
		expect(parse_settings({ prayerTitle: ' Prayer: {name} ' }).prayerTitle).toBe('Prayer: {name}');
		expect(parse_settings({ prayerTitle: 'Gebet' }).prayerTitle).toBe('Gebet: {name}');
	});

	it('validates the list names', () => {
		expect(parse_names([' Familie ', 'Familie', '', 3, 'Mission'], [])).toEqual(['Familie', 'Mission']);
		expect(parse_names('x', ['A'])).toEqual(['A']);
	});

	it('does not share the default lists', () => {
		parse_settings(null).prayerLists.push('X');
		expect(DEFAULT_SETTINGS.prayerLists).toHaveLength(4);
	});
});

describe('parse_day_logs', () => {
	it('keeps logs with a unique label and cleans the folder', () => {
		expect(
			parse_day_logs([
				{ label: ' Work log ', folder: ' /worklog/ ' },
				{ label: 'Work log', folder: 'other' },
				{ label: 'Dev log' },
				{ label: ' ', folder: 'x' },
				{ folder: 'y' },
				'z',
			]),
		).toEqual([
			{ label: 'Work log', folder: 'worklog' },
			{ label: 'Dev log', folder: '' },
		]);
	});

	it('is empty for non-arrays and in the defaults', () => {
		expect(parse_day_logs('x')).toEqual([]);
		expect(parse_settings({}).linkedDayLogs).toEqual([]);
	});
});

describe('default_settings', () => {
	it('uses German defaults for German', () => {
		expect(default_settings('de')).toEqual(DEFAULT_SETTINGS);
		expect(default_settings('de-AT').prayerTitle).toBe('Gebet: {name}');
	});

	it('uses English defaults for every other language', () => {
		for (const lang of ['en', 'fr', 'pt-BR', '']) {
			const settings = default_settings(lang);
			expect(settings.sections.map((s) => s.heading)).toEqual(['Dream', 'Thoughts', 'Prayer', 'Bible', 'Review of the day']);
			expect(settings.prayerLists).toEqual(['Family', 'Friends', 'Church', 'Mission']);
			expect(settings).toMatchObject({
				prayerTitle: 'Prayer: {name}',
				dateFormat: 'dd YYYY-MM-DD',
				titleFormat: 'dddd, MMMM D, YYYY',
			});
		}
	});

	it('keeps ids and folders independent of the language', () => {
		const de = default_settings('de');
		const en = default_settings('en');
		expect(en.sections.map((s) => s.id)).toEqual(de.sections.map((s) => s.id));
		expect(en).toMatchObject({ journalFolder: de.journalFolder, prayerFolder: de.prayerFolder, prayerLogFolder: de.prayerLogFolder });
	});

	it('returns fresh copies', () => {
		default_settings('en').sections[0]!.heading = 'X';
		default_settings('en').prayerLists.push('X');
		expect(default_settings('en').sections[0]!.heading).toBe('Dream');
		expect(default_settings('en').prayerLists).toHaveLength(4);
	});
});

describe('parse_settings with language defaults', () => {
	const en = default_settings('en');

	it('fills missing data from the given defaults', () => {
		expect(parse_settings(null, en)).toEqual(en);
		expect(parse_settings({ prayerLists: 'x', sections: 'x', dateFormat: ' ' }, en)).toMatchObject({
			prayerLists: en.prayerLists,
			sections: en.sections,
			dateFormat: 'dd YYYY-MM-DD',
		});
	});

	it('keeps stored values whatever the language', () => {
		const stored = parse_settings(null);
		expect(parse_settings(stored, en)).toEqual(stored);
	});
});
