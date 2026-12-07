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
