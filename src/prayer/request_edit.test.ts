import { describe, expect, it } from 'vitest';
import {
	add_request,
	answered_journal_lines,
	close_request,
	add_closing_note,
	edit_request,
	find_request,
	mark_ask,
	reopen_request,
	switch_closed,
	update_journal_lines,
} from './request_edit';

const FRONT = '---\nprayer-schema: 1\n---\n';

describe('add_request', () => {
	it('adds after the last open request and its notes', () => {
		const text = `${FRONT}- [ ] Eins\n- [ ] Zwei\n\t- Notiz\n- [x] Alt [answered:: 2026-01-01]\n`;
		expect(add_request(text, 'Drei', '2026-12-04')).toBe(
			`${FRONT}- [ ] Eins\n- [ ] Zwei\n\t- Notiz\n- [ ] Drei [created:: 2026-12-04]\n- [x] Alt [answered:: 2026-01-01]\n`,
		);
	});

	it('adds before the first answered request if none is open', () => {
		const text = `${FRONT}Text\n\n- [x] Alt\n`;
		expect(add_request(text, 'Neu', '2026-12-04')).toBe(`${FRONT}Text\n\n- [ ] Neu [created:: 2026-12-04]\n- [x] Alt\n`);
	});

	it('appends to a new note and keeps the final newline', () => {
		expect(add_request(FRONT, 'Neu', '2026-12-04')).toBe(`${FRONT}- [ ] Neu [created:: 2026-12-04]\n`);
	});

	it('separates from other text by a blank line and indents further lines', () => {
		expect(add_request(`${FRONT}Oben\n\n`, 'a\n\n b ', '2026-12-04')).toBe(
			`${FRONT}Oben\n\n- [ ] a [created:: 2026-12-04]\n\tb\n\n`,
		);
		expect(add_request('Oben', 'x', '2026-12-04')).toBe('Oben\n\n- [ ] x [created:: 2026-12-04]\n');
	});

	it('keeps CRLF line endings', () => {
		expect(add_request('- [ ] Eins\r\n', 'Zwei', '2026-12-04')).toBe(
			'- [ ] Eins\r\n- [ ] Zwei [created:: 2026-12-04]\r\n',
		);
	});
});

describe('find_request', () => {
	const lines = ['- [ ] Eins', 'Text', '- [ ] Zwei', '- [ ] Zwei'];

	it('finds the request at its line or the only moved match', () => {
		expect(find_request(lines, 0, '- [ ] Eins')?.line).toBe(0);
		expect(find_request(['neu', ...lines], 0, '- [ ] Eins')?.line).toBe(1);
	});

	it('refuses changed or ambiguous lines', () => {
		expect(find_request(lines, 0, '- [ ] Anders')).toBeNull();
		expect(find_request(lines, 1, '- [ ] Zwei')).toBeNull();
		expect(find_request(lines, 2, '- [ ] Zwei')?.line).toBe(2);
	});
});

describe('add_closing_note', () => {
	it('adds the note with the mark of the state below the notes', () => {
		const text = '- [x] Arbeit [answered:: 2026-12-04]\n  - ✅ 2026-12-04 Stelle\n- [ ] Andere\n';
		expect(add_closing_note(text, 0, '- [x] Arbeit [answered:: 2026-12-04]', '2026-12-07', ' gut eingelebt ')).toBe(
			'- [x] Arbeit [answered:: 2026-12-04]\n  - ✅ 2026-12-04 Stelle\n  - ✅ 2026-12-07 gut eingelebt\n- [ ] Andere\n',
		);
		expect(add_closing_note('- [-] A [archived:: 2026-12-01]\r\n', 0, '- [-] A [archived:: 2026-12-01]', '2026-12-07', 'n')).toBe(
			'- [-] A [archived:: 2026-12-01]\r\n\t- 🗃️ 2026-12-07 n\r\n',
		);
	});

	it('refuses open requests, blank notes and changed lines', () => {
		expect(add_closing_note('- [ ] A\n', 0, '- [ ] A', '2026-12-07', 'n')).toBeNull();
		expect(add_closing_note('- [x] A\n', 0, '- [x] A', '2026-12-07', '  ')).toBeNull();
		expect(add_closing_note('- [x] B\n', 0, '- [x] A', '2026-12-07', 'n')).toBeNull();
	});
});

describe('close_request', () => {
	it('checks the box and adds the date', () => {
		const text = '- [ ] Arbeit [created:: 2026-10-01]\n- [ ] Andere\n';
		expect(close_request(text, 0, '- [ ] Arbeit [created:: 2026-10-01]', 'answered', '2026-12-04')).toBe(
			'- [x] Arbeit [created:: 2026-10-01] [answered:: 2026-12-04]\n- [ ] Andere\n',
		);
	});

	it('adds the marked note below text and notes with their indentation', () => {
		const text = '- [ ] Arbeit\n  - alt\n- [ ] Andere\n';
		expect(close_request(text, 0, '- [ ] Arbeit', 'answered', '2026-12-04', ' Stelle bekommen ')).toBe(
			'- [x] Arbeit [answered:: 2026-12-04]\n  - alt\n  - ✅ 2026-12-04 Stelle bekommen\n- [ ] Andere\n',
		);
		expect(close_request('- [ ] A\r\n', 0, '- [ ] A', 'answered', '2026-12-04', 'n')).toBe(
			'- [x] A [answered:: 2026-12-04]\r\n\t- ✅ 2026-12-04 n\r\n',
		);
	});

	it('replaces an existing answered field and refuses changed lines', () => {
		expect(close_request('- [ ] A [answered:: alt] x\n', 0, '- [ ] A [answered:: alt] x', 'answered', '2026-12-04')).toBe(
			'- [x] A x [answered:: 2026-12-04]\n',
		);
		expect(close_request('- [ ] B\n', 0, '- [ ] A', 'answered', '2026-12-04')).toBeNull();
	});

	it('archives with [-] and the archived field', () => {
		expect(close_request('- [ ] A [created:: 2026-10-01]\n', 0, '- [ ] A [created:: 2026-10-01]', 'archived', '2026-12-05', 'zu allgemein')).toBe(
			'- [-] A [created:: 2026-10-01] [archived:: 2026-12-05]\n\t- 🗃️ 2026-12-05 zu allgemein\n',
		);
	});
});

describe('switch_closed', () => {
	it('swaps marker and field, keeping the date and notes', () => {
		const raw = '- [x] A [created:: 2026-10-01] [answered:: 2026-12-04]';
		const archived = '- [-] A [created:: 2026-10-01] [archived:: 2026-12-04]';
		expect(switch_closed(`${raw}\n\t- n\n`, 0, raw, '2026-12-05')).toBe(`${archived}\n\t- n\n`);
		expect(switch_closed(`${archived}\r\n`, 0, archived, '2026-12-05')).toBe(`${raw}\r\n`);
	});

	it('uses today without a date and refuses open or changed requests', () => {
		expect(switch_closed('- [X] B\n', 0, '- [X] B', '2026-12-05')).toBe('- [-] B [archived:: 2026-12-05]\n');
		expect(switch_closed('- [ ] B\n', 0, '- [ ] B', '2026-12-05')).toBeNull();
		expect(switch_closed('- [x] B\n', 0, '- [x] C', '2026-12-05')).toBeNull();
	});
});

describe('reopen_request', () => {
	it('unchecks and removes the date, keeping notes', () => {
		const raw = '- [x] A [created:: 2026-10-01] [answered:: 2026-12-04]';
		expect(reopen_request(`${raw}\n\t- n\n`, 0, raw)).toBe('- [ ] A [created:: 2026-10-01]\n\t- n\n');
		expect(reopen_request('- [X] B\n', 0, '- [X] B')).toBe('- [ ] B\n');
		expect(reopen_request('- [x] B\n', 0, '- [x] C')).toBeNull();
		expect(reopen_request('- [-] D [archived:: 2026-12-05]\n', 0, '- [-] D [archived:: 2026-12-05]')).toBe('- [ ] D\n');
	});
});

describe('answered_journal_lines', () => {
	it('builds the line and the indented note', () => {
		expect(answered_journal_lines('Erhört', '[[prayer_anna|Gebet: Anna]]', 'Arbeit')).toEqual([
			'- ✅ Erhört: [[prayer_anna|Gebet: Anna]] – Arbeit',
		]);
		expect(answered_journal_lines('Erhört', 'L', 'A', 'Notiz')).toEqual(['- ✅ Erhört: L – A', '\t- Notiz']);
	});
});

describe('deadline and ask', () => {
	it('adds a request with a deadline', () => {
		expect(add_request('', 'Prüfung', '2026-12-05', '2026-12-12')).toBe(
			'- [ ] Prüfung [created:: 2026-12-05] [deadline:: 2026-12-12]\n',
		);
	});

	it('moves to ask and closes from there', () => {
		const raw = '- [ ] A [created:: 2026-11-01]';
		const asked = '- [?] A [created:: 2026-11-01] [ask:: 2026-12-05]';
		expect(mark_ask(`${raw}\n`, 0, raw, '2026-12-05')).toBe(`${asked}\n`);
		expect(close_request(`${asked}\n`, 0, asked, 'answered', '2026-12-06')).toBe(
			'- [x] A [created:: 2026-11-01] [answered:: 2026-12-06]\n',
		);
	});

	it('reopens, dropping only a passed deadline', () => {
		const asked = '- [?] A [deadline:: 2026-12-10] [ask:: 2026-12-05]';
		expect(reopen_request(`${asked}\n`, 0, asked, '2026-12-06')).toBe('- [ ] A [deadline:: 2026-12-10]\n');
		const passed = '- [ ] B [deadline:: 2026-12-01]';
		expect(reopen_request(`${passed}\n`, 0, passed, '2026-12-06')).toBe('- [ ] B\n');
	});
});

describe('edit_request', () => {
	const raw = '- [ ] Arbeit [created:: 2026-12-01] suchen [deadline:: 2026-12-20]';
	const note = `${FRONT}${raw}\n  - Bewerbung\n  - 🔄 2026-12-02 Notiz\n- [ ] Andere\n`;
	const edit = (changes: Parameters<typeof edit_request>[4], expected = 'Arbeit suchen\n- Bewerbung') =>
		edit_request(note, 3, raw, expected, changes, '2026-12-06');

	it('changes text lines with their relative indentation, keeps fields and notes', () => {
		expect(edit({ text: 'Neue Arbeit\n  - Punkt 1\n    - tiefer\n  Satz' })).toBe(
			`${FRONT}- [ ] Neue Arbeit [created:: 2026-12-01] [deadline:: 2026-12-20]\n  - Punkt 1\n    - tiefer\n  Satz\n  - 🔄 2026-12-02 Notiz\n- [ ] Andere\n`,
		);
	});

	it('leaves unchanged text exactly as written', () => {
		expect(edit({ text: ' Arbeit suchen \n\n- Bewerbung ' })).toBe(note);
		expect(edit({ deadline: '2026-12-20', update: '  ' })).toBe(note);
	});

	it('sets or removes the deadline', () => {
		expect(edit({ deadline: null })).toBe(note.replace(' [deadline:: 2026-12-20]', ''));
		expect(edit({ deadline: '2027-01-01' })).toBe(note.replace('2026-12-20', '2027-01-01'));
	});

	it('adds a marked update below the notes, further lines indented', () => {
		expect(edit({ update: 'Gespräch gut\nnächste Woche mehr' })).toBe(
			`${FRONT}${raw}\n  - Bewerbung\n  - 🔄 2026-12-02 Notiz\n  - 🔄 2026-12-06 Gespräch gut\n    nächste Woche mehr\n- [ ] Andere\n`,
		);
	});

	it('refuses if the text changed meanwhile or the new text is blank', () => {
		expect(edit({ update: 'x' }, 'Arbeit suchen')).toBeNull();
		expect(edit({ text: ' \n ' })).toBeNull();
	});

	it('keeps CRLF and uses a tab without other lines', () => {
		const crlf = '- [ ] Eins [created:: 2026-12-01]\r\n';
		expect(edit_request(crlf, 0, '- [ ] Eins [created:: 2026-12-01]', 'Eins', { text: 'Zwei\n- Drei', update: 'U' }, '2026-12-06')).toBe(
			'- [ ] Zwei [created:: 2026-12-01]\r\n\t- Drei\r\n\t- 🔄 2026-12-06 U\r\n',
		);
	});
});

describe('update_journal_lines', () => {
	it('names the first line of the request', () => {
		expect(update_journal_lines('[[p|Gebet: A]]', 'Arbeit\nmehr', 'gut\nweiter')).toEqual([
			'- 🔄 [[p|Gebet: A]] – Arbeit: gut',
			'  weiter',
		]);
	});
});
