import { describe, expect, it } from 'vitest';
import type { SectionDef } from '../settings';
import { attachment_kind, attachment_kinds, entry_preview, parse_entry, plain_line, section_ids, strip_emoji } from './entry';

const DEFS: SectionDef[] = [
	{ id: 'dream', heading: 'Traum', hint: '' },
	{ id: 'thoughts', heading: 'Gedanken', hint: '' },
	{ id: 'prayer', heading: 'Gebet', hint: '' },
	{ id: 'bible', heading: 'Bibel', hint: '' },
	{ id: 'evening', heading: 'Abend', hint: '' },
];

const NOTE = [
	'---',
	'journal-schema: 1',
	'---',
	'Ohne Überschrift',
	'## Gedanken',
	'Ein **fetter** Gedanke mit [[prayer_anna|Anna]].',
	'',
	'![[media/diary/foto.jpg]]',
	'## Traum',
	'',
	'## Fremd',
	'Freier Text',
	'## Bibel',
	'- Gelesen: `b:Hebr 2`, `b:Ps 114`',
	'- [[Bibelstudium/Lesepläne/Plan/2026-11-30|Bibellese · Plan]]',
	'## Abend',
	'![[media/diary/rec.m4a]]',
	'![](media/Bild%201.png)',
	'![[Andere Notiz]]',
].join('\n');

describe('plain_line', () => {
	it('removes Markdown syntax and keeps the text', () => {
		expect(plain_line('> [!tip] 14:32')).toBe('14:32');
		expect(plain_line('- [x] Erledigt mit [Link](https://example.org)')).toBe('Erledigt mit Link');
		expect(plain_line('### Titel')).toBe('Titel');
		expect(plain_line('1. ==Wichtig== ~~alt~~ *kursiv*')).toBe('Wichtig alt kursiv');
		expect(plain_line('- ✅ Erhört: [[prayer_anna]] – Neue Arbeit')).toBe('✅ Erhört: prayer_anna – Neue Arbeit');
		expect(plain_line('Text %%Kommentar%% <!-- html --> weiter')).toBe('Text weiter');
	});

	it('drops fences, rules, embeds and invisible characters', () => {
		expect(plain_line('```js')).toBe('');
		expect(plain_line('---')).toBe('');
		expect(plain_line('![[bild.png]]')).toBe('');
		expect(plain_line('\u202d\u202d')).toBe('');
	});
});

describe('parse_entry', () => {
	const entry = parse_entry('2026-11-30', NOTE, DEFS);

	it('splits the note into sections with content in document order', () => {
		expect(entry.sections).toEqual([
			{ id: '', text: 'Ohne Überschrift' },
			{ id: 'thoughts', text: 'Ein fetter Gedanke mit Anna.' },
			{ id: '', text: 'Fremd\nFreier Text' },
			{ id: 'bible', text: 'Gelesen: b:Hebr 2, b:Ps 114\nBibellese · Plan' },
			{ id: 'evening', text: '' },
		]);
		expect(section_ids(entry)).toEqual(['thoughts', 'bible', 'evening']);
	});

	it('collects embedded files, not notes', () => {
		expect(entry.attachments).toEqual(['media/diary/foto.jpg', 'media/diary/rec.m4a', 'media/Bild 1.png']);
		expect(attachment_kinds(entry)).toEqual(['image', 'audio']);
	});

	it('handles notes without frontmatter and with CRLF', () => {
		const e = parse_entry('2026-01-01', '## Traum\r\nGeflogen\r\n', DEFS);
		expect(e.sections).toEqual([{ id: 'dream', text: 'Geflogen' }]);
	});
});

describe('attachment_kind', () => {
	it('detects the kind by extension', () => {
		expect(attachment_kind('a/b.JPG')).toBe('image');
		expect(attachment_kind('rec.webm')).toBe('audio');
		expect(attachment_kind('film.mp4')).toBe('video');
		expect(attachment_kind('doc.pdf')).toBe('pdf');
		expect(attachment_kind('data.zip')).toBe('other');
		expect(attachment_kind('ohne')).toBe('other');
	});
});

describe('entry_preview', () => {
	it('joins sections and cuts at a word boundary', () => {
		const e = parse_entry('2026-01-01', '## Traum\nEins zwei drei\n## Gedanken\nvier fünf', DEFS);
		expect(entry_preview(e)).toBe('Eins zwei drei vier fünf');
		expect(entry_preview(e, 12)).toBe('Eins zwei…');
	});

	it('leaves out emoji', () => {
		const e = parse_entry('2026-01-01', '## Gebet\n- ✅ Erhört: Anna – Job\n- 🔄 Tom 👍🏽 gut', DEFS);
		expect(entry_preview(e)).not.toMatch(/✅|🔄|👍/u);
	});
});

describe('strip_emoji', () => {
	it('removes pictures, keeps text symbols', () => {
		expect(strip_emoji('✅ Erhört 🗃️ alt 👨‍👩‍👧 Familie 🇩🇪 © 2026')).toBe('Erhört alt Familie © 2026');
		expect(strip_emoji('ohne Emoji')).toBe('ohne Emoji');
	});
});
