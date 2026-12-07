import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../settings';
import {
	append_to_section,
	apply_insert,
	find_sections,
	missing_sections,
	new_note_text,
	plan_insert,
	remove_empty_section,
} from './sections';

const DEFS = DEFAULT_SETTINGS.sections;

/** Insert section `id` into `text`; returns the new text and the line under the cursor. */
function insert(text: string, id: string): { text: string; cursor_line: string } {
	const plan = plan_insert(text.split('\n'), DEFS, id);
	if (!plan) throw new Error('no plan');
	const result = apply_insert(text, plan);
	return { text: result, cursor_line: `${plan.cursor.line}:${result.split('\n')[plan.cursor.line]}` };
}

describe('find_sections', () => {
	const note = [
		'---',
		'## Traum', // inside frontmatter: ignored
		'---',
		'## Gedanken',
		'',
		'```',
		'## Bibel', // inside code: ignored
		'```',
		'### Sub',
		'## Unbekannt',
		'text',
		'## Tagesrückblick ##',
		'  ',
		'# Top',
		'## Gedanken', // duplicate: ignored
	];

	it('finds known level-2 headings outside frontmatter and code', () => {
		expect(find_sections(note, DEFS)).toEqual([
			{ id: 'thoughts', line: 3, end: 9, empty: false },
			{ id: 'evening', line: 11, end: 13, empty: true },
		]);
	});

	it('lists missing sections in settings order', () => {
		expect(missing_sections(note, DEFS).map((s) => s.id)).toEqual(['dream', 'prayer', 'bible']);
	});
});

describe('plan_insert', () => {
	it('returns null for present or unknown sections', () => {
		expect(plan_insert(['## Traum'], DEFS, 'dream')).toBeNull();
		expect(plan_insert([], DEFS, 'nope')).toBeNull();
	});

	it('appends to a new note directly after the frontmatter', () => {
		const r = insert(new_note_text(), 'prayer');
		expect(r.text).toBe('---\njournal-schema: 1\n---\n## Gebet\n');
		expect(r.cursor_line).toBe('4:');
	});

	it('appends after an earlier section at the end, with a blank line', () => {
		const r = insert('## Traum\nflog', 'evening');
		expect(r.text).toBe('## Traum\nflog\n\n## Tagesrückblick\n');
		expect(r.cursor_line).toBe('4:');
	});

	it('appends after a trailing newline without doubling it', () => {
		expect(insert('## Traum\nflog\n', 'bible').text).toBe('## Traum\nflog\n\n## Bibel\n');
		expect(insert('## Traum\nflog\n\n', 'bible').text).toBe('## Traum\nflog\n\n## Bibel\n');
	});

	it('inserts before a later section when no earlier one exists', () => {
		const r = insert('---\nx: 1\n---\nfrei\n## Tagesrückblick\ngut', 'dream');
		expect(r.text).toBe('---\nx: 1\n---\nfrei\n\n## Traum\n\n\n## Tagesrückblick\ngut');
		expect(r.cursor_line).toBe('6:');
	});

	it('inserts after the nearest earlier section, before unknown headings', () => {
		const r = insert('## Traum\na\n\n## Notiz\nb\n## Tagesrückblick\nc', 'prayer');
		expect(r.text).toBe('## Traum\na\n\n## Gebet\n\n\n## Notiz\nb\n## Tagesrückblick\nc');
		expect(r.cursor_line).toBe('4:');
	});

	it('handles an empty document', () => {
		const r = insert('', 'dream');
		expect(r.text).toBe('## Traum\n');
		expect(r.cursor_line).toBe('1:');
	});
});

describe('remove_empty_section', () => {
	/** Remove section `id` from `text`, or null. */
	const remove = (text: string, id: string): string | null =>
		remove_empty_section(text.split('\n'), DEFS, id)?.join('\n') ?? null;

	it('undoes an insert in the middle', () => {
		const text = '## Traum\na\n\n## Notiz\nb';
		expect(remove(insert(text, 'prayer').text, 'prayer')).toBe(text);
	});

	it('undoes an insert at the end and into a new note', () => {
		expect(remove(insert('## Traum\nflog\n', 'bible').text, 'bible')).toBe('## Traum\nflog\n');
		expect(remove(insert(new_note_text(), 'dream').text, 'dream')).toBe(new_note_text());
		expect(remove('## Traum\n', 'dream')).toBe('');
	});

	it('undoes an insert before a later section', () => {
		const text = 'frei\n## Tagesrückblick\ngut';
		expect(remove(insert(text, 'dream').text, 'dream')).toBe('frei\n\n## Tagesrückblick\ngut');
	});

	it('keeps sections with content and ignores missing ones', () => {
		expect(remove('## Traum\n\nx\n', 'dream')).toBeNull();
		expect(remove('## Traum\n', 'prayer')).toBeNull();
	});
});

describe('append_to_section', () => {
	const add = ['- a', '- b'];

	it('inserts a missing section with the lines', () => {
		expect(append_to_section(new_note_text(), DEFS, 'bible', add)).toBe(
			`${new_note_text()}## Bibel\n\n- a\n- b\n`,
		);
	});

	it('replaces the blank lines of an empty section before the next heading', () => {
		const text = '## Bibel\n\n\n## Tagesrückblick\nx\n';
		expect(append_to_section(text, DEFS, 'bible', add)).toBe('## Bibel\n\n- a\n- b\n\n## Tagesrückblick\nx\n');
	});

	it('fills an empty section at the end without a final newline', () => {
		expect(append_to_section('## Bibel', DEFS, 'bible', add)).toBe('## Bibel\n\n- a\n- b\n');
	});

	it('continues a list without a blank line, keeps the gap to the next heading', () => {
		const text = '## Bibel\n\n- x\n\n## Tagesrückblick\n';
		expect(append_to_section(text, DEFS, 'bible', add)).toBe('## Bibel\n\n- x\n- a\n- b\n\n## Tagesrückblick\n');
	});

	it('separates other content with a blank line', () => {
		const text = '## Bibel\nText\n## Tagesrückblick\n';
		expect(append_to_section(text, DEFS, 'bible', add)).toBe('## Bibel\nText\n\n- a\n- b\n\n## Tagesrückblick\n');
	});

	it('appends at the end of the file', () => {
		expect(append_to_section('## Bibel\nText\n', DEFS, 'bible', add)).toBe('## Bibel\nText\n\n- a\n- b\n');
	});
});
