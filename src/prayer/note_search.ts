/** Searching person notes by name, notes with the person tag first (no Obsidian dependency). */

/** A note as the search sees it. */
export interface SearchCandidate<T> {
	item: T;
	/** Shown name, used for sorting. */
	title: string;
	/** Names it can be found by (title, aliases, file name). */
	names: readonly string[];
	/** Tags with or without `#`. */
	tags: readonly string[];
}

/** Tag setting without `#` and whitespace; null if it contains inner whitespace (invalid). */
export function clean_tag(value: string): string | null {
	const tag = value.trim().replace(/^#+/, '');
	return /\s/.test(tag) ? null : tag;
}

/** True if one of the tags is `tag` or nested below it (`person/family`), case ignored. */
export function has_tag(tags: readonly string[], tag: string): boolean {
	if (tag === '') return false;
	const wanted = tag.toLowerCase();
	return tags.some((raw) => {
		const t = raw.replace(/^#/, '').toLowerCase();
		return t === wanted || t.startsWith(`${wanted}/`);
	});
}

/**
 * Notes matching the query in a name (case ignored): tagged ones first, each group by title.
 * An empty query lists the tagged notes only (none without a tag setting).
 */
export function search_notes<T>(candidates: readonly SearchCandidate<T>[], query: string, tag: string, max: number): T[] {
	const q = query.trim().toLowerCase();
	const by_title = (a: SearchCandidate<T>, b: SearchCandidate<T>): number => a.title.localeCompare(b.title);
	const tagged: SearchCandidate<T>[] = [];
	const others: SearchCandidate<T>[] = [];
	for (const c of candidates) {
		const is_tagged = has_tag(c.tags, tag);
		if (q === '' ? !is_tagged : !c.names.some((n) => n.toLowerCase().includes(q))) continue;
		(is_tagged ? tagged : others).push(c);
	}
	return [...tagged.sort(by_title), ...others.sort(by_title)].slice(0, max).map((c) => c.item);
}
