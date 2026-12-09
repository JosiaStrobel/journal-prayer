/** Text of an impression split into plain text and links, e.g. to show a play button for voice notes. */

/** File extensions Obsidian plays as audio, with their MIME type (for sharing the file). */
const AUDIO_MIME: Readonly<Record<string, string>> = {
	mp3: 'audio/mpeg',
	wav: 'audio/wav',
	m4a: 'audio/mp4',
	'3gp': 'audio/3gpp',
	flac: 'audio/flac',
	ogg: 'audio/ogg',
	oga: 'audio/ogg',
	opus: 'audio/ogg',
	webm: 'audio/webm',
};
const AUDIO_EXTENSIONS = Object.keys(AUDIO_MIME);

/** MIME type of an audio file extension (any case), or null for other files. */
export function audio_mime(extension: string): string | null {
	return AUDIO_MIME[extension.toLowerCase()] ?? null;
}

/** Wikilink `[[target|label]]` (also as embed `![[…]]`) or Markdown link `[label](target)`. */
const LINK = /!?\[\[([^\]|]+)(?:\|([^\]]*))?\]\]|!?\[([^\]]*)\]\(([^)]+)\)/g;

/** Part of an impression text. */
export type TextPart =
	| { kind: 'text'; text: string }
	/** `target` without heading or block (`#…`), decoded for Markdown links. */
	| { kind: 'link'; target: string; label: string; audio: boolean };

/** True if the link target is an audio file. */
export function is_audio_target(target: string): boolean {
	const ext = /\.([a-z0-9]+)$/i.exec(target)?.[1]?.toLowerCase();
	return ext !== undefined && AUDIO_EXTENSIONS.includes(ext);
}

/** Link target without `#heading`/`#^block`; Markdown links URL-decoded (kept as is if invalid). */
function clean_target(target: string, markdown: boolean): string {
	let path = target.trim().replace(/^<|>$/g, '');
	if (markdown) {
		try {
			path = decodeURIComponent(path);
		} catch {
			// Not URL-encoded: keep the target as written.
		}
	}
	return path.replace(/#.*$/, '');
}

/** Split a text into plain text and links (in order); text without links is one part. */
export function text_parts(text: string): TextPart[] {
	const parts: TextPart[] = [];
	let last = 0;
	for (const m of text.matchAll(LINK)) {
		if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) });
		const markdown = m[1] === undefined;
		const target = clean_target(markdown ? m[4]! : m[1]!, markdown);
		const label = (markdown ? m[3] : m[2])?.trim() || target.replace(/^.*\//, '');
		parts.push({ kind: 'link', target, label, audio: is_audio_target(target) });
		last = m.index + m[0].length;
	}
	if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
	return parts;
}

/** Text without its audio links, and the audio links as written (kept when the text is edited). */
export function split_audio_links(text: string): { text: string; links: string[] } {
	const links: string[] = [];
	const rest = text.replace(LINK, (link: string, wiki?: string, _a?: string, _b?: string, md?: string) => {
		if (!is_audio_target(clean_target(wiki ?? md ?? '', wiki === undefined))) return link;
		links.push(link);
		return '';
	});
	return { text: rest.replace(/[ \t]{2,}/g, ' ').trim(), links };
}

/** Plain text to send to someone: links as their labels, audio links left out, spaces tidied. */
export function share_text(text: string): string {
	return text_parts(text)
		.map((part) => (part.kind === 'text' ? part.text : part.audio ? '' : part.label))
		.join('')
		.replace(/[ \t]{2,}/g, ' ')
		.trim();
}

/** Targets of the audio links in a text, in order. */
export function audio_targets(text: string): string[] {
	return text_parts(text).flatMap((part) => (part.kind === 'link' && part.audio ? [part.target] : []));
}
