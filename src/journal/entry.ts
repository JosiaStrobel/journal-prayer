/** Journal entry as plain text per section, for the journal overview (timeline and search). */

import type { SectionDef } from '../settings';
import { body_start } from '../shared/frontmatter';
import { find_sections } from './sections';

/** Text of one part of an entry; `id` is `''` for text outside the known sections. */
export interface EntrySection {
	id: string;
	/** Plain text without Markdown syntax, one line per non-empty source line. */
	text: string;
}

/** A parsed journal note. */
export interface JournalEntry {
	date: string;
	/** Parts with content (text or attachments), in document order. */
	sections: EntrySection[];
	/** Link targets of embedded files (not notes), in document order. */
	attachments: string[];
}

export type AttachmentKind = 'image' | 'audio' | 'video' | 'pdf' | 'other';

const EXTENSIONS: Record<string, AttachmentKind> = {
	png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image',
	bmp: 'image', avif: 'image', heic: 'image',
	m4a: 'audio', mp3: 'audio', wav: 'audio', ogg: 'audio', webm: 'audio', flac: 'audio',
	aac: 'audio', '3gp': 'audio',
	mp4: 'video', mov: 'video', mkv: 'video', ogv: 'video',
	pdf: 'pdf',
};

const WIKI_EMBED = /!\[\[([^\]|#^]+)[^\]]*\]\]/g;
const MD_EMBED = /!\[[^\]]*\]\(\s*<?([^)>\s]+)>?[^)]*\)/g;
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

/** Kind of an attachment by its file extension. */
export function attachment_kind(path: string): AttachmentKind {
	const dot = path.lastIndexOf('.');
	return dot < 0 ? 'other' : (EXTENSIONS[path.slice(dot + 1).toLowerCase()] ?? 'other');
}

/** True if a link target has a file extension other than `.md`. */
function is_file(target: string): boolean {
	const name = target.slice(target.lastIndexOf('/') + 1);
	const dot = name.lastIndexOf('.');
	return dot > 0 && name.slice(dot + 1).toLowerCase() !== 'md';
}

/** Embedded files of a line. */
function line_attachments(line: string): string[] {
	const targets = [...line.matchAll(WIKI_EMBED), ...line.matchAll(MD_EMBED)]
		.sort((a, b) => a.index - b.index)
		.map((m) => decode(m[1]!.trim()));
	return targets.filter(is_file);
}

/** Percent-decoded link target; unchanged if it is not valid percent encoding. */
function decode(target: string): string {
	try {
		return decodeURIComponent(target);
	} catch {
		return target;
	}
}

/** A source line as plain text: embeds, comments and Markdown syntax removed. */
export function plain_line(line: string): string {
	let s = line.replace(INVISIBLE, '');
	if (/^\s*(`{3,}|~{3,})/.test(s) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(s)) return '';
	s = s
		.replace(/%%.*?%%/g, '')
		.replace(/<!--.*?-->/g, '')
		.replace(WIKI_EMBED, '')
		.replace(MD_EMBED, '')
		.replace(/^\s*(>\s?)+/, '')
		.replace(/^\[![^\]]*\][-+]?\s*/, '')
		.replace(/^\s*#{1,6}\s+/, '')
		.replace(/^\s*([-*+]|\d+[.)])\s+/, '')
		.replace(/^\[.\]\s+/, '')
		.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
		.replace(/\[\[([^\]]*)\]\]/g, '$1')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/\*\*|__|~~|==|[*`]/g, '');
	return s.replace(/\s+/g, ' ').trim();
}

/** Spaces as long as the match, so offsets stay the same. */
function blank(match: string): string {
	return ' '.repeat(match.length);
}

/**
 * A source line with what `plain_line` drops blanked out (same length): comments, embeds and
 * link targets, so a search in the raw line finds the words the index saw.
 */
export function mask_line(line: string): string {
	return line
		.replace(/%%.*?%%/g, blank)
		.replace(/<!--.*?-->/g, blank)
		.replace(WIKI_EMBED, blank)
		.replace(MD_EMBED, blank)
		.replace(/\[\[[^\]|]*\|/g, blank)
		.replace(/\]\([^)]*\)/g, blank);
}

/** Plain text of source lines, without empty lines. */
function plain_text(lines: readonly string[]): string {
	return lines.map(plain_line).filter((l) => l !== '').join('\n');
}

/** Lines of one part of a note: `[from, to)`, without its heading; `heading` is its line or null. */
export interface PartLines {
	id: string;
	heading: number | null;
	from: number;
	to: number;
}

/** Note text as lines without `\r`. */
export function note_lines(text: string): string[] {
	return text.split('\n').map((l) => l.replace(/\r$/, ''));
}

/**
 * Parts of a note with content (text or attachments), in document order: text outside the known
 * sections (id `''`) and the sections. Their index is the index in `JournalEntry.sections`.
 */
export function entry_parts(lines: readonly string[], defs: readonly SectionDef[]): PartLines[] {
	const found = find_sections(lines, defs).sort((a, b) => a.line - b.line);
	const parts: PartLines[] = [];
	let pos = body_start(lines);
	for (const s of found) {
		parts.push({ id: '', heading: null, from: pos, to: s.line });
		parts.push({ id: s.id, heading: s.line, from: s.line + 1, to: s.end });
		pos = s.end;
	}
	parts.push({ id: '', heading: null, from: pos, to: lines.length });
	return parts.filter((p) => has_content(lines.slice(p.from, p.to)));
}

/** True if lines have plain text or attachments. */
function has_content(lines: readonly string[]): boolean {
	return lines.some((line) => plain_line(line) !== '' || line_attachments(line).length > 0);
}

/** Parse a journal note into plain text per section and its attachments. */
export function parse_entry(date: string, text: string, defs: readonly SectionDef[]): JournalEntry {
	const lines = note_lines(text);
	const sections: EntrySection[] = [];
	const attachments: string[] = [];
	for (const part of entry_parts(lines, defs)) {
		const part_lines = lines.slice(part.from, part.to);
		attachments.push(...part_lines.flatMap(line_attachments));
		sections.push({ id: part.id, text: plain_text(part_lines) });
	}
	return { date, sections, attachments };
}

/** Ids of the known sections with content, each once, in document order. */
export function section_ids(entry: JournalEntry): string[] {
	return [...new Set(entry.sections.map((s) => s.id).filter((id) => id !== ''))];
}

/** Kinds of the attachments, each once, in the order of `AttachmentKind`. */
export function attachment_kinds(entry: JournalEntry): AttachmentKind[] {
	const kinds = new Set(entry.attachments.map(attachment_kind));
	return (['image', 'audio', 'video', 'pdf', 'other'] as const).filter((k) => kinds.has(k));
}

// Emoji shown as pictures (✅, 🔄, 🗃️, flags, skin tones, ZWJ sequences); text symbols like © stay.
const EMOJI = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\p{Emoji_Modifier}|\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;

/** Text without emoji; spaces left behind are merged. */
export function strip_emoji(text: string): string {
	return text.replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').trim();
}

/** Start of the entry's text in one line, cut at a word boundary after `max_chars` with "…". */
export function entry_preview(entry: JournalEntry, max_chars = 200): string {
	const text = strip_emoji(entry.sections.map((s) => s.text).filter((t) => t !== '').join(' ').replace(/\n/g, ' '));
	if (text.length <= max_chars) return text;
	const cut = text.lastIndexOf(' ', max_chars);
	return `${text.slice(0, cut > max_chars / 2 ? cut : max_chars).trimEnd()}…`;
}
