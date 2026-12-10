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

/** Placeholder for the name in the title template of prayer notes. */
export const NAME_PLACEHOLDER = '{name}';

/** Title of a new prayer note from the template, e.g. `Gebet: {name}` → `Gebet: Anna`. */
export function prayer_title(template: string, name: string): string {
	return template.replace(NAME_PLACEHOLDER, name.trim());
}

/** The name inside `title` for the first matching template (text around `{name}`); else `title`. */
export function strip_title_template(title: string, templates: readonly string[]): string {
	for (const template of templates) {
		const at = template.indexOf(NAME_PLACEHOLDER);
		if (at < 0) continue;
		const prefix = template.slice(0, at);
		const suffix = template.slice(at + NAME_PLACEHOLDER.length);
		if (prefix === '' && suffix === '') continue;
		if (title.length <= prefix.length + suffix.length || !title.startsWith(prefix) || !title.endsWith(suffix)) continue;
		const name = title.slice(prefix.length, title.length - suffix.length).trim();
		if (name !== '') return name;
	}
	return title;
}
