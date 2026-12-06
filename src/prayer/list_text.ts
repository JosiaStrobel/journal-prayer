/**
 * List editing in a plain text field (no Obsidian dependency): list items show as `• ` instead of
 * `- `. The first line is the request's task line and never becomes a list item.
 */

/** Text, selection start and end of a text field. */
export interface TextState {
	value: string;
	start: number;
	end: number;
}

const BULLET = '• ';
const ITEM = /^([ \t]*)• /;
const MARKDOWN_ITEM = /^([ \t]*)[-*+] /;

/** Markdown list markers of further lines (`- `, `* `, `+ `) shown as `• `. */
export function to_bullets(text: string): string {
	return text
		.split('\n')
		.map((l, i) => (i === 0 ? l : l.replace(MARKDOWN_ITEM, `$1${BULLET}`)))
		.join('\n');
}

/** `• ` of further lines back to Markdown `- `. */
export function from_bullets(text: string): string {
	return text
		.split('\n')
		.map((l, i) => (i === 0 ? l : l.replace(ITEM, '$1- ')))
		.join('\n');
}

/** Index of the line that holds position `pos`. */
function line_of(value: string, pos: number): number {
	return value.slice(0, pos).split('\n').length - 1;
}

/**
 * Apply `edit` to every selected line except the first line of the text; edits change only the
 * start of a line, the selection moves with them.
 */
function edit_lines(state: TextState, edit: (line: string) => string): TextState {
	const lines = state.value.split('\n');
	const first = Math.max(1, line_of(state.value, state.start));
	const last = line_of(state.value, state.end);
	const out: string[] = [];
	let old_pos = 0;
	let new_pos = 0;
	let start = state.start;
	let end = state.end;
	lines.forEach((line, i) => {
		const next = i >= first && i <= last ? edit(line) : line;
		const delta = next.length - line.length;
		const move = (p: number): number => Math.min(new_pos + next.length, Math.max(new_pos, p - old_pos + new_pos + delta));
		// A selection starting at the line start keeps starting there.
		const selected = state.start !== state.end && state.start === old_pos;
		if (state.start >= old_pos && state.start <= old_pos + line.length) start = selected ? new_pos : move(state.start);
		if (state.end >= old_pos && state.end <= old_pos + line.length) end = move(state.end);
		out.push(next);
		old_pos += line.length + 1;
		new_pos += next.length + 1;
	});
	return { value: out.join('\n'), start, end };
}

/** Remove one level of indentation: a tab or up to four spaces. */
function outdent_line(line: string): string {
	return line.replace(/^(\t| {1,4})/, '');
}

/**
 * Enter in a list item: a new item with the same indentation; in an empty item: one level less
 * indented, or no item at all. Null for the default behaviour (no list item, selection, first line).
 */
export function list_enter(state: TextState): TextState | null {
	if (state.start !== state.end) return null;
	const { value, start } = state;
	const line_start = value.lastIndexOf('\n', start - 1) + 1;
	if (line_start === 0) return null;
	const line_end = value.indexOf('\n', start) === -1 ? value.length : value.indexOf('\n', start);
	const line = value.slice(line_start, line_end);
	const m = ITEM.exec(line);
	if (!m || start < line_start + m[0].length) return null;
	if (line.slice(m[0].length).trim() === '') {
		const next = m[1] !== '' ? outdent_line(line) : '';
		const pos = line_start + next.length;
		return { value: value.slice(0, line_start) + next + value.slice(line_end), start: pos, end: pos };
	}
	const insert = `\n${m[1]!}${BULLET}`;
	const pos = start + insert.length;
	return { value: value.slice(0, start) + insert + value.slice(start), start: pos, end: pos };
}

/**
 * List on/off for the selected lines: all items → plain lines, else items. On the first line only,
 * a new item below it.
 */
export function toggle_list(state: TextState): TextState {
	const { value } = state;
	if (line_of(value, state.end) === 0) {
		const line_end = value.indexOf('\n') === -1 ? value.length : value.indexOf('\n');
		const insert = `\n${BULLET}`;
		const pos = line_end + insert.length;
		return { value: value.slice(0, line_end) + insert + value.slice(line_end), start: pos, end: pos };
	}
	const lines = value.split('\n').slice(Math.max(1, line_of(value, state.start)), line_of(value, state.end) + 1);
	const all_items = lines.every((l) => ITEM.test(l));
	return edit_lines(state, (line) => (all_items ? line.replace(ITEM, '$1') : ITEM.test(line) ? line : line.replace(/^([ \t]*)/, `$1${BULLET}`)));
}

/** Indent (`1`, a tab) or outdent (`-1`) the selected lines, the first line excepted. */
export function indent_lines(state: TextState, direction: 1 | -1): TextState {
	return edit_lines(state, (line) => (direction === 1 ? `\t${line}` : outdent_line(line)));
}
