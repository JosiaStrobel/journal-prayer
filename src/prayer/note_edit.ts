import { remove_key, replace_list_item, set_plain, set_scalar } from '../shared/frontmatter_lines';

/** Changed properties of a prayer note; missing fields stay as they are. */
export interface PrayerNoteChanges {
	/** New title; `old` is replaced in `aliases` as well. */
	title?: { old: string; next: string };
	/** Link to the person's note; null removes `prayer-subject`. */
	subject?: string | null;
	/** Prayer list; empty removes `prayer-list`. */
	list?: string;
	/** Cycle in written form; empty removes `prayer-cycle` (default cycle applies). */
	cycle?: string;
	/** True writes `prayer-paused: true`, false removes it. */
	paused?: boolean;
}

/** Set a scalar, or remove the key if `value` is empty or null. */
function set_or_remove(text: string, key: string, value: string | null): string | null {
	return value === null || value === '' ? remove_key(text, key) : set_scalar(text, key, value);
}

/**
 * Apply property changes line by line. Returns the new text (the same text if nothing changes),
 * or null if one of the properties has a form that cannot be edited safely.
 */
export function edit_prayer_note(text: string, changes: PrayerNoteChanges): string | null {
	const steps: ((current: string) => string | null)[] = [];
	const { title, subject, list, cycle, paused } = changes;
	if (title && title.next !== title.old) {
		steps.push((s) => set_scalar(s, 'title', title.next));
		if (title.old !== '') steps.push((s) => replace_list_item(s, 'aliases', title.old, title.next));
	}
	if (subject !== undefined) steps.push((s) => set_or_remove(s, 'prayer-subject', subject));
	if (list !== undefined) steps.push((s) => set_or_remove(s, 'prayer-list', list));
	if (cycle !== undefined) steps.push((s) => set_or_remove(s, 'prayer-cycle', cycle));
	if (paused !== undefined) steps.push((s) => (paused ? set_plain(s, 'prayer-paused', 'true') : remove_key(s, 'prayer-paused')));
	let current: string | null = text;
	for (const step of steps) {
		if (current === null) return null;
		current = step(current);
	}
	return current;
}
