import { describe, expect, it } from 'vitest';
import { from_bullets, indent_lines, list_enter, type TextState, to_bullets, toggle_list } from './list_text';

/** State from a text with `|` as cursor or `[` … `]` as selection. */
function state(marked: string): TextState {
	if (marked.includes('|')) {
		const start = marked.indexOf('|');
		return { value: marked.replace('|', ''), start, end: start };
	}
	const start = marked.indexOf('[');
	const end = marked.indexOf(']') - 1;
	return { value: marked.replace('[', '').replace(']', ''), start, end };
}

/** Text with the cursor or selection marked like `state`. */
function marked(s: TextState): string {
	if (s.start === s.end) return `${s.value.slice(0, s.start)}|${s.value.slice(s.start)}`;
	return `${s.value.slice(0, s.start)}[${s.value.slice(s.start, s.end)}]${s.value.slice(s.end)}`;
}

describe('to_bullets / from_bullets', () => {
	it('converts list markers of further lines both ways', () => {
		const text = '- Titel\n- a\n\t* b\nText - kein Punkt\n+ c';
		expect(to_bullets(text)).toBe('- Titel\n• a\n\t• b\nText - kein Punkt\n• c');
		expect(from_bullets(to_bullets(text))).toBe('- Titel\n- a\n\t- b\nText - kein Punkt\n- c');
	});
});

describe('list_enter', () => {
	it('starts a new item with the same indentation', () => {
		expect(marked(list_enter(state('T\n\t• ab|c'))!)).toBe('T\n\t• ab\n\t• |c');
	});

	it('outdents an empty indented item, then ends the list', () => {
		expect(marked(list_enter(state('T\n• a\n\t• |'))!)).toBe('T\n• a\n• |');
		expect(marked(list_enter(state('T\n• a\n• |'))!)).toBe('T\n• a\n|');
	});

	it('keeps the default on plain lines, the first line, before the bullet and with a selection', () => {
		expect(list_enter(state('T\nText|'))).toBeNull();
		expect(list_enter(state('• T|'))).toBeNull();
		expect(list_enter(state('T\n|• a'))).toBeNull();
		expect(list_enter(state('T\n• [a]'))).toBeNull();
	});
});

describe('toggle_list', () => {
	it('makes lines items, or plain if all are items', () => {
		expect(marked(toggle_list(state('T\n[a\n\tb]')))).toBe('T\n[• a\n\t• b]');
		expect(marked(toggle_list(state('T\n• a\n\t• b|')))).toBe('T\n• a\n\tb|');
		expect(marked(toggle_list(state('T\n|')))).toBe('T\n• |');
	});

	it('adds an item below the first line instead of changing it', () => {
		expect(marked(toggle_list(state('Ti|tel\n• a')))).toBe('Titel\n• |\n• a');
	});
});

describe('indent_lines', () => {
	it('indents and outdents selected lines except the first', () => {
		expect(marked(indent_lines(state('[T\n• a\n• b]'), 1))).toBe('[T\n\t• a\n\t• b]');
		expect(marked(indent_lines(state('T\n  • a|'), -1))).toBe('T\n• a|');
		expect(marked(indent_lines(state('T\n• |a'), -1))).toBe('T\n• |a');
	});
});
