import { describe, expect, it } from 'vitest';
import {
	add_impression,
	append_voice_note,
	delete_impression,
	edit_impression,
	impression_journal_line,
	mark_share,
	mark_shared,
	parse_impressions,
	unmark_share,
} from './impressions';
import { add_request } from './request_edit';
import { parse_requests } from './requests';

const NOTE = '---\nprayer-schema: 1\n---\n- [ ] Work [created:: 2026-11-02]\n';

describe('add_impression', () => {
	it('adds the section at the end when missing', () => {
		expect(add_impression(NOTE, 'Isaiah 41:10', '2026-12-05')).toBe(`${NOTE}\n## Impressions\n\n- 2026-12-05 Isaiah 41:10\n`);
	});

	it('appends to an existing section before the next heading', () => {
		const text = `${NOTE}\n## Impressions\n\n- 2026-12-01 First\n\n## Other\n`;
		expect(add_impression(text, 'Second\nline', '2026-12-05')).toBe(
			`${NOTE}\n## Impressions\n\n- 2026-12-01 First\n- 2026-12-05 Second line\n\n## Other\n`,
		);
	});

	it('leaves the note unchanged for empty text', () => {
		expect(add_impression(NOTE, '  \n ', '2026-12-05')).toBe(NOTE);
	});
});

describe('parse_impressions', () => {
	it('reads entries with and without date, only inside the section', () => {
		const lines = `${NOTE}- outside\n\n## Impressions\n- 2026-12-01 First\n- Undated\nplain text\n-  \n## Other\n- 2026-12-02 Not here`.split('\n');
		expect(parse_impressions(lines).map((i) => [i.date, i.text])).toEqual([
			['2026-12-01', 'First'],
			[null, 'Undated'],
		]);
	});

	it('returns nothing without the section', () => {
		expect(parse_impressions(NOTE.split('\n'))).toEqual([]);
	});
});

describe('add_request with impressions', () => {
	it('puts the first request before the impressions section', () => {
		const text = '---\nprayer-schema: 1\n---\nAbout Anna.\n\n## Impressions\n\n- 2026-12-01 First\n';
		const result = add_request(text, 'Work', '2026-12-05');
		expect(result).toBe('---\nprayer-schema: 1\n---\nAbout Anna.\n\n- [ ] Work [created:: 2026-12-05]\n\n## Impressions\n\n- 2026-12-01 First\n');
		expect(parse_requests(result.split('\n'))).toHaveLength(1);
	});
});

describe('impression_journal_line', () => {
	it('joins link and text on one line', () => {
		expect(impression_journal_line('[[anna|Anna]]', 'a\nb')).toBe('- 💡 [[anna|Anna]] – a b');
	});
});

describe('passing impressions on', () => {
	const SECTION = `${NOTE}\n## Impressions\n\n`;

	it('adds the share field when marked', () => {
		expect(add_impression(NOTE, 'Be brave', '2026-12-06', true)).toBe(`${SECTION}- 2026-12-06 Be brave [share:: open]\n`);
	});

	it('reads the share state and hides the fields in the text', () => {
		const text = `${SECTION}- 2026-12-01 A\n- 2026-12-02 B [share:: open]\n- 2026-12-03 C [shared:: 2026-12-04]\n- 2026-12-05 [share:: open]\n`;
		expect(parse_impressions(text.split('\n')).map((i) => [i.text, i.share, i.shared_on])).toEqual([
			['A', 'none', null],
			['B', 'open', null],
			['C', 'shared', '2026-12-04'],
		]);
	});

	it('marks as passed on and keeps CRLF', () => {
		const text = `${SECTION}- 2026-12-02 B [share:: open]\n`.replace(/\n/g, '\r\n');
		const entry = parse_impressions(text.split('\n'))[0]!;
		expect(mark_shared(text, entry.line, entry.raw, '2026-12-08')).toBe(
			`${SECTION}- 2026-12-02 B [shared:: 2026-12-08]\n`.replace(/\n/g, '\r\n'),
		);
	});

	it('removes the mark', () => {
		const text = `${SECTION}- 2026-12-02 B [share:: open]\n`;
		const entry = parse_impressions(text.split('\n'))[0]!;
		expect(unmark_share(text, entry.line, entry.raw)).toBe(`${SECTION}- 2026-12-02 B\n`);
	});

	it('finds a moved line by its text and refuses a changed one', () => {
		const text = `${SECTION}- 2026-12-02 B [share:: open]\n`;
		const entry = parse_impressions(text.split('\n'))[0]!;
		const moved = text.replace('## Impressions\n', '## Impressions\n- 2026-12-01 New\n');
		expect(mark_shared(moved, entry.line, entry.raw, '2026-12-08')).toContain('- 2026-12-02 B [shared:: 2026-12-08]');
		expect(mark_shared(text.replace('B [', 'X ['), entry.line, entry.raw, '2026-12-08')).toBeNull();
	});
});

describe('append_voice_note', () => {
	it('puts text and link on one line', () => {
		expect(append_voice_note('', ' Hello ', '[[rec.webm]]')).toBe('Hello [[rec.webm]]');
	});
	it('adds below an earlier draft', () => {
		expect(append_voice_note('Typed\n', 'Spoken', null)).toBe('Typed\nSpoken');
	});
	it('keeps only the link without text', () => {
		expect(append_voice_note('', '', '[[rec.webm]]')).toBe('[[rec.webm]]');
	});
	it('changes nothing without text and link', () => {
		expect(append_voice_note('Typed', '  ', null)).toBe('Typed');
	});
});

const WITH = '# Anna\n\n## Impressions\n\n* 2026-12-05 Hope [[rec.webm]] [share:: open]\r\n- 2026-12-06 Peace\n';

describe('edit_impression', () => {
	it('keeps bullet, date, audio link and fields', () => {
		const lines = WITH.split('\n');
		expect(edit_impression(WITH, 4, lines[4]!.replace(/\r$/, ''), 'New\ntext')).toBe(
			'# Anna\n\n## Impressions\n\n* 2026-12-05 New text [[rec.webm]] [share:: open]\r\n- 2026-12-06 Peace\n',
		);
	});
	it('refuses an empty text or a changed entry', () => {
		expect(edit_impression(WITH, 5, '- 2026-12-06 Peace', ' ')).toBeNull();
		expect(edit_impression(WITH, 5, '- 2026-12-06 Other', 'X')).toBeNull();
	});
});

describe('delete_impression', () => {
	it('removes only the entry', () => {
		expect(delete_impression(WITH, 5, '- 2026-12-06 Peace')).toBe(
			'# Anna\n\n## Impressions\n\n* 2026-12-05 Hope [[rec.webm]] [share:: open]\r\n',
		);
	});
	it('returns null when the entry is gone', () => {
		expect(delete_impression(WITH, 5, '- 2026-12-06 Other')).toBeNull();
	});
});

describe('mark_share', () => {
	it('adds the open field', () => {
		expect(mark_share(WITH, 5, '- 2026-12-06 Peace')).toBe(WITH.replace('Peace\n', 'Peace [share:: open]\n'));
	});
});
