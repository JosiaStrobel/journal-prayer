/** Linked day logs (e.g. work log, dev log): files written outside the plugin, only linked from journal notes. */

import { journal_path } from './journal_path';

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
