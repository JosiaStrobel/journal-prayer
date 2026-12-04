/** Prayer log of one device: frontmatter `prayer-log-schema`, then lines `YYYY-MM-DD [[link]]`. */

/** Current version of the prayer log format. */
export const PRAYER_LOG_SCHEMA_VERSION = 1;

/** One prayer: date and the link text inside `[[…]]` (without alias or heading). */
export interface LogEntry {
	date: string;
	link: string;
}

const LINE = /^(\d{4}-\d{2}-\d{2})[ \t]+\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\][ \t]*$/;
const SCHEMA = /^prayer-log-schema:[ \t]*(\d+)[ \t]*$/m;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Content of a new, empty log. */
export function new_log(): string {
	return `---\nprayer-log-schema: ${PRAYER_LOG_SCHEMA_VERSION}\n---\n`;
}

/** True if the log has a newer format that must not be read or written. */
export function is_newer_log(content: string): boolean {
	const front = FRONTMATTER.exec(content)?.[1];
	const version = front === undefined ? NaN : Number(SCHEMA.exec(front)?.[1] ?? NaN);
	return Number.isFinite(version) && version > PRAYER_LOG_SCHEMA_VERSION;
}

/** Entries of a log; unreadable lines are skipped. */
export function parse_log(content: string): LogEntry[] {
	if (is_newer_log(content)) return [];
	const entries: LogEntry[] = [];
	for (const line of content.split('\n')) {
		const m = LINE.exec(line.replace(/\r$/, ''));
		if (m) entries.push({ date: m[1]!, link: m[2]!.trim() });
	}
	return entries;
}

/** Log line for a prayer. */
export function log_line(date: string, link: string): string {
	return `${date} [[${link}]]`;
}

/** Append a line to a log (an empty content becomes a new log). */
export function add_to_log(content: string, line: string): string {
	const base = content.trim() === '' ? new_log() : content;
	const eol = base.includes('\r\n') ? '\r\n' : '\n';
	const separator = base.endsWith('\n') ? '' : eol;
	return `${base}${separator}${line}${eol}`;
}

/** Remove the last line for `date` whose link resolves to the target; same content if none. */
export function remove_from_log(content: string, date: string, is_target: (link: string) => boolean): string {
	const lines = content.split('\n');
	for (let i = lines.length - 1; i >= 0; i--) {
		const m = LINE.exec(lines[i]!.replace(/\r$/, ''));
		if (m && m[1] === date && is_target(m[2]!.trim())) {
			lines.splice(i, 1);
			return lines.join('\n');
		}
	}
	return content;
}
