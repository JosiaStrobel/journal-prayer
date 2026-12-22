/**
 * Position of a search hit in the raw journal note (no Obsidian dependency): the index holds plain
 * text per part, the editor the raw file, so the hit is searched again in the part's raw lines.
 */
import type { SectionDef } from '../settings';
import { text_hits } from '../shared/text_search';
import { entry_parts, mask_line, note_lines, type PartLines } from './entry';

/** Line and column in the note, both from 0 (as `EditorPosition`). */
export interface LinePos {
	line: number;
	ch: number;
}

/** Range of a hit in the note. */
export interface HitRange {
	from: LinePos;
	to: LinePos;
}

/** Line and column of an offset in lines joined with `\n`, starting at line `first`. */
function line_pos(text: string, first: number, offset: number): LinePos {
	let line = first;
	let line_start = 0;
	for (let i = text.indexOf('\n'); i >= 0 && i < offset; i = text.indexOf('\n', i + 1)) {
		line++;
		line_start = i + 1;
	}
	return { line, ch: offset - line_start };
}

/** Range of the terms in a part's lines (close together, else the earliest), or null. */
function part_hit(lines: readonly string[], part: PartLines, terms: readonly string[]): HitRange | null {
	const text = lines.slice(part.from, part.to).map(mask_line).join('\n');
	const span = text_hits(text, terms)?.span;
	if (!span) return null;
	return { from: line_pos(text, part.from, span[0]), to: line_pos(text, part.from, span[1]) };
}

/**
 * Range of the hit in the raw note: the terms in part number `part` (index in
 * `JournalEntry.sections`), else in any part (the note changed since indexing); else the heading of
 * that part, or null (open at the top).
 */
export function entry_hit_position(
	raw: string,
	defs: readonly SectionDef[],
	part: number,
	terms: readonly string[],
): HitRange | null {
	const lines = note_lines(raw);
	const parts = entry_parts(lines, defs);
	const own = parts[part];
	if (terms.length > 0) {
		for (const p of own ? [own, ...parts.filter((q) => q !== own)] : parts) {
			const hit = part_hit(lines, p, terms);
			if (hit) return hit;
		}
	}
	if (own?.heading == null) return null;
	const at = { line: own.heading, ch: 0 };
	return { from: at, to: at };
}
