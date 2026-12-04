import { describe, expect, it } from 'vitest';
import { bible_reading_lines, readings_on } from './bible_reading';

describe('readings_on', () => {
	const log = [
		'---',
		'reading-log-schema: 1',
		'---',
		'earlier Ps 55',
		'2026-11-18 Hebr 2',
		'2026-11-13 Ps 114',
		'2026-11-18  Ps 119,1-8 \r',
		'own remark',
		'2026-11-18',
		'',
	].join('\n');

	it('returns the passages of the date in file order', () => {
		expect(readings_on(log, '2026-11-18')).toEqual(['Hebr 2', 'Ps 119,1-8']);
	});

	it('returns nothing for other dates', () => {
		expect(readings_on(log, '2026-11-19')).toEqual([]);
	});
});

describe('bible_reading_lines', () => {
	const plan_note = {
		path: 'Bibelstudium/Lesepläne/Plan/2026-11-18.md',
		link: '[[Bibelstudium/Lesepläne/Plan/2026-11-18|Bibellese · Plan]]',
	};

	it('builds a passage line and a link line', () => {
		expect(bible_reading_lines('', ['Hebr 2', 'Ps 114', 'Hebr 2'], [plan_note], 'Gelesen')).toEqual([
			'- Gelesen: `b:Hebr 2`, `b:Ps 114`',
			`- ${plan_note.link}`,
		]);
	});

	it('skips passages and links already in the note', () => {
		const note = 'Text `!b:Hebr 2` and [[Bibelstudium/Lesepläne/Plan/2026-11-18]]';
		expect(bible_reading_lines(note, ['Hebr 2', 'Ps 114'], [plan_note], 'Gelesen')).toEqual([
			'- Gelesen: `b:Ps 114`',
		]);
	});

	it('returns nothing if everything is present', () => {
		const note = `- Gelesen: \`b:Hebr 2\`\n- ${plan_note.link}\n`;
		expect(bible_reading_lines(note, ['Hebr 2'], [plan_note], 'Gelesen')).toEqual([]);
	});
});
