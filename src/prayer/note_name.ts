/** File names of prayer notes: `prayer_<name>`, lower case ASCII with underscores. */

const UMLAUTS: Readonly<Record<string, string>> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

/** Base file name (without `.md`) for a prayer note about `name`, e.g. `prayer_juergen_mueller`. */
export function prayer_file_name(name: string): string {
	const slug = name
		.toLowerCase()
		.replace(/[äöüß]/g, (c) => UMLAUTS[c] ?? c)
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
	return slug === '' ? 'prayer' : `prayer_${slug}`;
}

/** First free name: `base`, then `base_2`, `base_3`, … */
export function unique_name(base: string, is_taken: (name: string) => boolean): string {
	if (!is_taken(base)) return base;
	let n = 2;
	while (is_taken(`${base}_${n}`)) n++;
	return `${base}_${n}`;
}

/** Title without one of the `prefixes` (e.g. `Gebet: `); unchanged if nothing would remain. */
export function strip_title_prefix(title: string, prefixes: readonly string[]): string {
	for (const prefix of prefixes) {
		if (prefix !== '' && title.startsWith(prefix) && title.length > prefix.length) return title.slice(prefix.length).trim();
	}
	return title;
}
