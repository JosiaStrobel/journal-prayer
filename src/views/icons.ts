import { getIcon } from 'obsidian';
import type { IconColor } from './menu_tooltips';

/** First available icon of the candidates (names differ between Obsidian versions), else the last. */
export function first_icon(...candidates: string[]): string {
	return candidates.find((name) => getIcon(name) !== null) ?? candidates[candidates.length - 1]!;
}

/** Icon of the journal overview. */
export function journal_icon(): string {
	return first_icon('notebook-pen', 'book-open-text', 'book');
}

/** Icon of events (event notes, event links under the journal title). */
export function event_icon(): string {
	return first_icon('calendar-range', 'calendar-days', 'calendar');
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

/** Icon colors of the default journal sections (same as in `styles.css`); own sections: theme color. */
const SECTION_COLORS: Record<string, IconColor> = {
	dream: 'purple',
	thoughts: 'yellow',
	prayer: 'red',
	bible: 'blue',
	evening: 'orange',
};

/** Icon color of a journal section in menus; null = theme color. */
export function section_color(id: string): IconColor | null {
	return SECTION_COLORS[id] ?? null;
}

/** Icon of the "Bible reading" button. */
export function bible_reading_icon(): string {
	return first_icon('book-open-check', 'book-plus', 'book-open');
}
