import { describe, expect, it } from 'vitest';
import { ask_since, first_line, inline_fields, is_active, needs_ask, parse_requests } from './requests';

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
		'  - Text der Card',
		'  - ✅ 2026-12-03 Zum 1.1. die Stelle',
		'',
		'    weiter eingerückt',
		'',
		'```',
		'- [ ] im Code',
		'```',
		'- [X] Ohne Felder [created:: bald]\r',
		'  - [ ] Unteraufgabe ist Text',
		'- [-] Zu allgemein [archived:: 2026-12-05] [prayed-before:: 40]',
		'- [/] Kein Anliegen',
		'- [?] Wie war die Prüfung? [ask:: 2026-12-04] [deadline:: 2026-12-01] [prayed-before:: viele]',
		'Text unten',
	];
	const requests = parse_requests(note);

	it('finds top-level tasks outside frontmatter and code', () => {
		expect(requests.map((r) => r.text)).toEqual([
			'Prüfung im Februar',
			'Neue Arbeitsstelle\n- Text der Card',
			'Ohne Felder\n- [ ] Unteraufgabe ist Text',
			'Zu allgemein',
			'Wie war die Prüfung?',
		]);
	});

	it('reads state and date fields', () => {
		expect(requests[0]).toMatchObject({ line: 4, end: 5, state: 'open', created: '2026-12-03', answered_on: null });
		expect(requests[1]).toMatchObject({ state: 'answered', created: '2026-10-01', answered_on: '2026-12-03' });
		expect(requests[2]).toMatchObject({ state: 'answered', created: null });
		expect(requests[3]).toMatchObject({ state: 'archived', answered_on: null, archived_on: '2026-12-05' });
		expect(requests[4]).toMatchObject({ state: 'ask', ask_on: '2026-12-04', deadline: '2026-12-01' });
	});

	it('reads prayed-before as a whole number, else 0', () => {
		expect(requests.map((r) => r.prayed_before)).toEqual([0, 0, 0, 40, 0]);
	});

	it('collects notes from the first marked line, keeping inner blank lines but not trailing ones', () => {
		expect(requests[1]).toMatchObject({ line: 5, text_end: 7, end: 10 });
		expect(requests[1]!.notes).toEqual(['- ✅ 2026-12-03 Zum 1.1. die Stelle', '', '  weiter eingerückt']);
		expect(requests[2]!.notes).toEqual([]);
	});
});

describe('multi-line requests', () => {
	const [multi, marks] = parse_requests([
		'- [ ] In Berufung führen [created:: 2026-12-01]',
		'\tSchritte gehen',
		'\t- Gaben zeigen',
		'\t\t- tiefer',
		'',
		'\t1. nummeriert',
		'\t- 🔄 2026-12-06 Update',
		'\t  zweite Zeile',
		'\t- danach wieder Notiz',
		'- [-] Abgelegt',
		'  - 🗃️ 2026-12-05 überholt',
		'  - 🗃 ohne Variante',
	]);

	it('reads all indented lines up to the first marked note as text', () => {
		expect(multi).toMatchObject({
			text: 'In Berufung führen\nSchritte gehen\n- Gaben zeigen\n\t- tiefer\n1. nummeriert',
			text_end: 6,
			end: 9,
		});
		expect(multi!.notes).toEqual(['- 🔄 2026-12-06 Update', '  zweite Zeile', '- danach wieder Notiz']);
		expect(first_line(multi!.text)).toBe('In Berufung führen');
	});

	it('knows the archive marker with and without variation selector', () => {
		expect(marks).toMatchObject({ text: 'Abgelegt', notes: ['- 🗃️ 2026-12-05 überholt', '- 🗃 ohne Variante'] });
	});
});

describe('needs_ask / is_active', () => {
	const [open, due, ask, done] = parse_requests([
		'- [ ] Ohne Termin',
		'- [ ] Prüfung [deadline:: 2026-12-04]',
		'- [?] Gespräch [ask:: 2026-12-02]',
		'- [x] Erledigt [deadline:: 2026-12-01]',
	]);

	it('keeps a request active up to and including its deadline', () => {
		expect([open, due, ask, done].map((r) => is_active(r!, '2026-12-04'))).toEqual([true, true, false, false]);
		expect([open, due, ask, done].map((r) => needs_ask(r!, '2026-12-04'))).toEqual([false, false, true, false]);
	});

	it('moves it to ask the day after', () => {
		expect(is_active(due!, '2026-12-05')).toBe(false);
		expect(needs_ask(due!, '2026-12-05')).toBe(true);
		expect([due, ask].map((r) => ask_since(r!))).toEqual(['2026-12-04', '2026-12-02']);
	});
});
