import { describe, expect, it } from 'vitest';
import { edit_prayer_note } from './note_edit';

const NOTE = [
	'---',
	'title: "Gebet: Anna"',
	'aliases:',
	'  - "Gebet: Anna"',
	'  - Anna',
	'prayer-schema: 1',
	'prayer-subject: "[[anna]]"',
	'prayer-list: Familie # comment',
	'prayer-cycle: 1w',
	'other: 007',
	'---',
	'- [ ] Anliegen',
	'',
].join('\n');

describe('edit_prayer_note', () => {
	it('returns the same text without changes', () => {
		expect(edit_prayer_note(NOTE, {})).toBe(NOTE);
		expect(edit_prayer_note(NOTE, { title: { old: 'Gebet: Anna', next: 'Gebet: Anna' }, cycle: '1w' })).toBe(NOTE);
	});

	it('replaces title and the matching alias, keeping quotes', () => {
		const next = edit_prayer_note(NOTE, { title: { old: 'Gebet: Anna', next: 'Gebet: Anna M.' } });
		expect(next).toBe(NOTE.replace('title: "Gebet: Anna"', 'title: "Gebet: Anna M."').replace('  - "Gebet: Anna"', '  - "Gebet: Anna M."'));
	});

	it('sets list and cycle, other lines stay', () => {
		const next = edit_prayer_note(NOTE, { list: 'Freunde', cycle: 'mon, thu' });
		expect(next).toContain('prayer-list: Freunde\n');
		expect(next).toContain('prayer-cycle: mon, thu\n');
		expect(next).toContain('other: 007\n');
	});

	it('removes empty list, cycle and a null subject', () => {
		const next = edit_prayer_note(NOTE, { list: '', cycle: '', subject: null }) ?? '';
		expect(next).not.toContain('prayer-list');
		expect(next).not.toContain('prayer-cycle');
		expect(next).not.toContain('prayer-subject');
		expect(next).toContain('prayer-schema: 1\nother: 007\n---');
	});

	it('adds missing keys', () => {
		const text = '---\ntitle: X\nprayer-schema: 1\n---\n';
		expect(edit_prayer_note(text, { subject: '[[bob]]', list: 'Mission' })).toBe(
			'---\ntitle: X\nprayer-schema: 1\nprayer-subject: "[[bob]]"\nprayer-list: Mission\n---\n',
		);
	});

	it('pauses and resumes', () => {
		const paused = edit_prayer_note(NOTE, { paused: true }) ?? '';
		expect(paused).toContain('other: 007\nprayer-paused: true\n---');
		expect(edit_prayer_note(paused, { paused: false })).toBe(NOTE);
	});

	it('refuses unsafe forms', () => {
		const text = '---\ntitle: X\nprayer-list:\n  - A\n  - B\n---\n';
		expect(edit_prayer_note(text, { list: 'C' })).toBeNull();
		expect(edit_prayer_note('---\ntitle: X\n', { list: 'C' })).toBeNull();
	});
});
