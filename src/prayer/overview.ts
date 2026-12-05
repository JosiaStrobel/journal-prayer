/** Grouping of prayer subjects for the overview. */

/** Group of subjects under one prayer list; `list` is empty for subjects without a list. */
export interface ListGroup<T> {
	list: string;
	items: T[];
}

/**
 * Group items by list: lists in settings order first, then other lists alphabetically, then
 * items without a list. Items keep their order within a group; empty groups are left out.
 */
export function group_by_list<T>(items: readonly T[], list_of: (item: T) => string, order: readonly string[]): ListGroup<T>[] {
	const groups = new Map<string, T[]>();
	for (const item of items) {
		const list = list_of(item);
		groups.set(list, [...(groups.get(list) ?? []), item]);
	}
	const others = [...groups.keys()].filter((l) => l !== '' && !order.includes(l)).sort((a, b) => a.localeCompare(b));
	return [...order, ...others, '']
		.filter((list) => groups.has(list))
		.map((list) => ({ list, items: groups.get(list)! }));
}

/** Answered items, newest first; items without a date at the end; ties keep their order. */
export function sort_answered<T>(items: readonly T[], date_of: (item: T) => string | null): T[] {
	return [...items].sort((a, b) => {
		const da = date_of(a);
		const db = date_of(b);
		if (da === db) return 0;
		if (da === null) return 1;
		if (db === null) return -1;
		return da < db ? 1 : -1;
	});
}

/** Lower case without diacritics, for searching (`Müller` → `muller`). */
function fold(text: string): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** True if every word of `query` occurs in one of the texts; an empty query matches all. */
export function matches_query(texts: readonly string[], query: string): boolean {
	const words = fold(query).split(/\s+/).filter((w) => w !== '');
	const haystack = texts.map(fold);
	return words.every((word) => haystack.some((text) => text.includes(word)));
}
