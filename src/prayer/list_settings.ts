/** Changes to the configured prayer lists (order and paused lists), without Obsidian. */

/** The settings a list change touches. */
export interface ListSettings {
	prayerLists: string[];
	pausedLists: string[];
}

/** List name as stored: one line, trimmed. */
export function clean_list_name(name: string): string {
	return name.replace(/[\r\n]+/g, ' ').trim();
}

/** Lists with `name` appended; null if the name is empty or already configured. */
export function add_list(lists: readonly string[], name: string): string[] | null {
	const clean = clean_list_name(name);
	if (clean === '' || lists.includes(clean)) return null;
	return [...lists, clean];
}

/**
 * Settings with list `old` renamed to `next` (position and paused state kept; a list that is not
 * configured stays so). Null if `next` is empty or another configured list has it.
 */
export function rename_list(settings: ListSettings, old: string, next: string): ListSettings | null {
	const clean = clean_list_name(next);
	if (clean === '' || (clean !== old && settings.prayerLists.includes(clean))) return null;
	const swap = (l: string): string => (l === old ? clean : l);
	return {
		prayerLists: settings.prayerLists.map(swap),
		pausedLists: [...new Set(settings.pausedLists.map(swap))],
	};
}

/**
 * True if list `name` can move by `delta` (−1 up, +1 down). A list that is not configured is shown
 * after the configured ones: it can always move down and, if there are configured lists, up.
 */
export function can_move_list(lists: readonly string[], name: string, delta: -1 | 1): boolean {
	const index = lists.indexOf(name);
	if (index < 0) return delta === 1 || lists.length > 0;
	return index + delta >= 0 && index + delta < lists.length;
}

/**
 * Lists with `name` moved by `delta`; unchanged copy if it cannot move. A list that is not
 * configured is added: at the end (down) or before the last configured list (up).
 */
export function move_list(lists: readonly string[], name: string, delta: -1 | 1): string[] {
	const result = [...lists];
	if (!can_move_list(lists, name, delta)) return result;
	const index = lists.indexOf(name);
	if (index < 0) {
		result.splice(delta === 1 ? result.length : result.length - 1, 0, name);
		return result;
	}
	[result[index], result[index + delta]] = [result[index + delta]!, result[index]!];
	return result;
}

/** Settings without list `name` (also not paused any more). */
export function remove_list(settings: ListSettings, name: string): ListSettings {
	return {
		prayerLists: settings.prayerLists.filter((l) => l !== name),
		pausedLists: settings.pausedLists.filter((l) => l !== name),
	};
}
