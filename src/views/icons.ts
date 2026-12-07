import { getIcon } from 'obsidian';

/** First available icon of the candidates (names differ between Obsidian versions), else the last. */
export function first_icon(...candidates: string[]): string {
	return candidates.find((name) => getIcon(name) !== null) ?? candidates[candidates.length - 1]!;
}

/** Icon of the journal overview. */
export function journal_icon(): string {
	return first_icon('notebook-pen', 'book-open-text', 'book');
}

/** Icon for "ask about it later". */
export function ask_icon(): string {
	return first_icon('message-circle-question-mark', 'message-circle-question', 'help-circle');
}

/** Icon candidates of the default journal sections, by section id. */
const SECTION_ICONS: Record<string, string[]> = {
	dream: ['moon-star', 'moon'],
	thoughts: ['lightbulb', 'message-square'],
	prayer: ['heart-handshake', 'hand-heart', 'heart'],
	bible: ['book-open', 'book'],
	evening: ['sunset', 'moon'],
};

/** Icon of a journal section (bar, timeline, calendar, search); own sections get a generic one. */
export function section_icon(id: string): string {
	return first_icon(...(SECTION_ICONS[id] ?? ['hash']));
}

/** Icon of the "Bible reading" button. */
export function bible_reading_icon(): string {
	return first_icon('book-open-check', 'book-plus', 'book-open');
}
