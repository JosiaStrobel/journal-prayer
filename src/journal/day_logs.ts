/** Linked day logs (e.g. work log, dev log): files written outside the plugin, only linked from journal notes. */

import { journal_date, journal_path } from './journal_path';

/** One linked log: label of the link and root folder of its files (`<folder>/<year>/<date>.md`). */
export interface DayLogDef {
	label: string;
	/** Empty while the row is being set up in the settings; such logs are ignored. */
	folder: string;
}

/** Link to the log file of a day. */
export interface DayLogLink {
	label: string;
	path: string;
}

/** Links to the log files of `date` that exist, in settings order. */
export function day_log_links(
	logs: readonly DayLogDef[],
	date: string,
	exists: (path: string) => boolean,
): DayLogLink[] {
	return logs
		.filter((log) => log.folder !== '')
		.map((log) => ({ label: log.label, path: journal_path(log.folder, date) }))
		.filter((link) => exists(link.path));
}

/** True if `path` lies inside the folder of a log, so creating or deleting it can change links. */
export function in_day_log_folder(logs: readonly DayLogDef[], path: string): boolean {
	return logs.some((log) => log.folder !== '' && path.startsWith(`${log.folder}/`));
}

/** Log file of a day: its log and date. */
export interface DayLogFile {
	log: DayLogDef;
	date: string;
}

/** The log and date of `path` if it is a day file (`<folder>/<year>/<date>.md`) of a log, else null. */
export function day_log_of(logs: readonly DayLogDef[], path: string): DayLogFile | null {
	for (const log of logs) {
		if (log.folder === '') continue;
		const date = journal_date(log.folder, path);
		if (date !== null) return { log, date };
	}
	return null;
}

/** Ascending dates of the day files of the log in `folder` among `paths`; other files are ignored. */
export function log_dates(folder: string, paths: Iterable<string>): string[] {
	const dates: string[] = [];
	for (const path of paths) {
		const date = journal_date(folder, path);
		if (date !== null) dates.push(date);
	}
	return dates.sort();
}
