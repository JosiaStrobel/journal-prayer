import { describe, expect, it } from 'vitest';
import { inline_fields, parse_requests } from './requests';

describe('inline_fields', () => {
	it('extracts fields and cleans the text', () => {
		const { text, fields } = inline_fields('Neue Arbeit [created:: 2026-10-01]  bald [answered:: 2026-12-03]');
		expect(text).toBe('Neue Arbeit bald');
		expect([...fields]).toEqual([
			['created', '2026-10-01'],
			['answered', '2026-12-03'],
		]);
	});
});

describe('parse_requests', () => {
	const note = [
		'---',
		'- [ ] in frontmatter',
		'---',
		'Text oben',
		'- [ ] Prüfung im Februar [created:: 2026-12-03]',
		'- [x] Neue Arbeitsstelle [created:: 2026-10-01] [answered:: 2026-12-03]',
		'  - Zum 1.1. die Stelle',
		'',
		'    weiter eingerückt',
		'',
		'```',
		'- [ ] im Code',
		'```',
		'- [X] Ohne Felder [created:: bald]\r',
		'  - [ ] Unteraufgabe ist Notiz',
		'Text unten',
	];
	const requests = parse_requests(note);

	it('finds top-level tasks outside frontmatter and code', () => {
		expect(requests.map((r) => r.text)).toEqual(['Prüfung im Februar', 'Neue Arbeitsstelle', 'Ohne Felder']);
	});

	it('reads state and date fields', () => {
		expect(requests[0]).toMatchObject({ line: 4, end: 5, answered: false, created: '2026-12-03', answered_on: null });
		expect(requests[1]).toMatchObject({ answered: true, created: '2026-10-01', answered_on: '2026-12-03' });
		expect(requests[2]).toMatchObject({ answered: true, created: null });
	});

	it('collects indented notes, keeping inner blank lines but not trailing ones', () => {
		expect(requests[1]).toMatchObject({ line: 5, end: 9 });
		expect(requests[1]!.notes).toEqual(['- Zum 1.1. die Stelle', '', '  weiter eingerückt']);
		expect(requests[2]!.notes).toEqual(['- [ ] Unteraufgabe ist Notiz']);
	});
});
