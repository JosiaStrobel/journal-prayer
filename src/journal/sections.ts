import type { SectionDef } from '../settings';

/** Current version of the journal note format (frontmatter `journal-schema`). */
export const JOURNAL_SCHEMA_VERSION = 1;

/** Position in a text as line and column, like Obsidian's `EditorPosition`. */
export interface TextPos {
	line: number;
	ch: number;
}

/** A known section found in a note. */
export interface FoundSection {
	id: string;
	/** Line of the `##` heading. */
	line: number;
	/** First line after the section: next heading of level 1–2, or the line count. */
	end: number;
	/** True if the section has only blank lines. */
	empty: boolean;
}

/** Text to insert at `pos`, and where the cursor goes afterwards. */
export interface InsertPlan {
	pos: TextPos;
	text: string;
	cursor: TextPos;
}

const HEADING = /^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const LIST_ITEM = /^[ \t]*[-*+][ \t]/;
const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/;

/** First line after the YAML frontmatter, or 0 without frontmatter. */
export function body_start(lines: readonly string[]): number {
	if (lines[0]?.trimEnd() !== '---') return 0;
	for (let i = 1; i < lines.length; i++) {
		const line = lines[i]!.trimEnd();
		if (line === '---' || line === '...') return i + 1;
	}
	return 0;
}

/** Headings outside code blocks as [line, level, title], in document order. */
function headings(lines: readonly string[]): [number, number, string][] {
	const result: [number, number, string][] = [];
	let fence: string | null = null;
	for (let i = body_start(lines); i < lines.length; i++) {
		const line = lines[i]!.replace(/\r$/, '');
		const f = FENCE.exec(line);
		if (fence !== null) {
			if (f && f[1]![0] === fence[0] && f[1]!.length >= fence.length) fence = null;
			continue;
		}
		if (f) {
			fence = f[1]!;
			continue;
		}
		const h = HEADING.exec(line);
		if (h) result.push([i, h[1]!.length, h[2]!.trim()]);
	}
	return result;
}

/** Known sections of a note (first `##` heading per section), in document order. */
export function find_sections(lines: readonly string[], defs: readonly SectionDef[]): FoundSection[] {
	const all = headings(lines);
	const found: FoundSection[] = [];
	all.forEach(([line, level, title], k) => {
		if (level !== 2) return;
		const def = defs.find((d) => d.heading === title);
		if (!def || found.some((s) => s.id === def.id)) return;
		const next = all.slice(k + 1).find(([, l]) => l <= 2);
		const end = next ? next[0] : lines.length;
		const empty = lines.slice(line + 1, end).every((l) => l.trim() === '');
		found.push({ id: def.id, line, end, empty });
	});
	return found;
}

/** Sections from the settings that the note does not contain yet, in settings order. */
export function missing_sections(lines: readonly string[], defs: readonly SectionDef[]): SectionDef[] {
	const found = find_sections(lines, defs);
	return defs.filter((d) => !found.some((s) => s.id === d.id));
}

/**
 * Plan inserting the heading of section `id`: after the nearest present section that comes
 * earlier in the settings order, else before the nearest later one, else at the end.
 * Returns null if the section is unknown or already present.
 */
export function plan_insert(lines: readonly string[], defs: readonly SectionDef[], id: string): InsertPlan | null {
	const index = defs.findIndex((d) => d.id === id);
	if (index < 0) return null;
	const found = find_sections(lines, defs);
	if (found.some((s) => s.id === id)) return null;
	const heading = `## ${defs[index]!.heading}`;
	const order = (s: FoundSection): number => defs.findIndex((d) => d.id === s.id);
	const before = found.filter((s) => order(s) < index).sort((a, b) => order(b) - order(a))[0];
	const after = found.filter((s) => order(s) > index).sort((a, b) => order(a) - order(b))[0];
	const at = before ? before.end : after ? after.line : lines.length;
	return at < lines.length ? insert_before(lines, at, heading) : insert_at_end(lines, heading);
}

/** True if a blank line should separate new text from line `i - 1`. */
function needs_gap(lines: readonly string[], i: number): boolean {
	return i > body_start(lines) && lines[i - 1]!.trim() !== '';
}

/** Insert a heading with an empty line for the cursor before line `at`. */
function insert_before(lines: readonly string[], at: number, heading: string): InsertPlan {
	const gap = needs_gap(lines, at) ? '\n' : '';
	const cursor = at + gap.length + 1;
	return { pos: { line: at, ch: 0 }, text: `${gap}${heading}\n\n\n`, cursor: { line: cursor, ch: 0 } };
}

/** Append a heading at the end; the cursor goes to the new last line. */
function insert_at_end(lines: readonly string[], heading: string): InsertPlan {
	const last = lines.length - 1;
	const pos = { line: last, ch: lines[last]!.length };
	// Lines before the insertion point: all, or all but a trailing empty line.
	const content_end = lines[last] === '' ? last : lines.length;
	let prefix = lines[last] === '' ? '' : '\n';
	if (needs_gap(lines, content_end)) prefix += '\n';
	const cursor = last + prefix.length + 1;
	return { pos, text: `${prefix}${heading}\n`, cursor: { line: cursor, ch: 0 } };
}

/** Apply an insert plan to a text (for files that are not open in an editor). */
export function apply_insert(text: string, plan: InsertPlan): string {
	const lines = text.split('\n');
	let offset = plan.pos.ch;
	for (let i = 0; i < plan.pos.line; i++) offset += lines[i]!.length + 1;
	return text.slice(0, offset) + plan.text + text.slice(offset);
}

/** Content of a new journal note: frontmatter only. */
export function new_note_text(): string {
	return `---\njournal-schema: ${JOURNAL_SCHEMA_VERSION}\n---\n`;
}

/**
 * Lines of the note without section `id` if that section is present and empty, else null.
 * Keeps one blank line at the joint and a final newline.
 */
export function remove_empty_section(
	lines: readonly string[],
	defs: readonly SectionDef[],
	id: string,
): string[] | null {
	const section = find_sections(lines, defs).find((s) => s.id === id);
	if (!section?.empty) return null;
	const head = lines.slice(0, section.line);
	if (section.end === lines.length) {
		while (head.length > body_start(lines) && head[head.length - 1]!.trim() === '') head.pop();
		return [...head, ''];
	}
	const tail = lines.slice(section.end);
	const joint_blank = head.length > 0 && head[head.length - 1]!.trim() === '' && tail[0]!.trim() === '';
	return joint_blank ? [...head, ...tail.slice(1)] : [...head, ...tail];
}

/** Replace the text between `from` and `to` (both positions in the old text). */
export interface TextEdit {
	from: TextPos;
	to: TextPos;
	text: string;
}

/**
 * Plan appending `new_lines` at the end of section `id`. A list continues without a blank line,
 * other content gets one; blank lines of an empty section are replaced. Null if the section is
 * missing or there is nothing to append.
 */
export function plan_append(
	lines: readonly string[],
	defs: readonly SectionDef[],
	id: string,
	new_lines: readonly string[],
): TextEdit | null {
	const section = find_sections(lines, defs).find((s) => s.id === id);
	if (!section || new_lines.length === 0) return null;
	const body = new_lines.join('\n');
	const at_end = section.end === lines.length;
	const end_of = (line: number): TextPos => ({ line, ch: lines[line]!.length });
	if (section.empty) {
		return { from: end_of(section.line), to: end_of(section.end - 1), text: `\n\n${body}\n` };
	}
	let last = section.end - 1;
	while (lines[last]!.trim() === '') last--;
	const gap = LIST_ITEM.test(lines[last]!) && LIST_ITEM.test(new_lines[0]!) ? '' : '\n';
	// Keep a blank line before the next heading.
	const tail = last + 1 === section.end && !at_end ? '\n' : '';
	return { from: end_of(last), to: end_of(last), text: `\n${gap}${body}${tail}` };
}

/** Apply an edit to a text (for files that are not open in an editor). */
export function apply_edit(text: string, edit: TextEdit): string {
	const offset = (pos: TextPos): number => {
		const lines = text.split('\n');
		let result = pos.ch;
		for (let i = 0; i < pos.line; i++) result += lines[i]!.length + 1;
		return result;
	};
	return text.slice(0, offset(edit.from)) + edit.text + text.slice(offset(edit.to));
}

/** Append `new_lines` to section `id` of a text, inserting the section first if it is missing. */
export function append_to_section(
	text: string,
	defs: readonly SectionDef[],
	id: string,
	new_lines: readonly string[],
): string {
	const insert = plan_insert(text.split('\n'), defs, id);
	const base = insert ? apply_insert(text, insert) : text;
	const edit = plan_append(base.split('\n'), defs, id, new_lines);
	return edit ? apply_edit(base, edit) : base;
}
