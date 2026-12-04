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
