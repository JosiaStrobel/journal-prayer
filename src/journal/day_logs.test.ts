import { describe, expect, it } from 'vitest';
import { day_log_links, in_day_log_folder } from './day_logs';

const LOGS = [
	{ label: 'Work log', folder: 'worklog' },
	{ label: 'Unset', folder: '' },
	{ label: 'Dev log', folder: 'logs/dev' },
];

describe('day_log_links', () => {
	it('links existing files in settings order and skips logs without folder', () => {
		const files = new Set(['worklog/2026/2026-12-15.md', 'logs/dev/2026/2026-12-15.md']);
		expect(day_log_links(LOGS, '2026-12-15', (p) => files.has(p))).toEqual([
			{ label: 'Work log', path: 'worklog/2026/2026-12-15.md' },
			{ label: 'Dev log', path: 'logs/dev/2026/2026-12-15.md' },
		]);
	});

	it('returns nothing when no file exists', () => {
		expect(day_log_links(LOGS, '2026-12-15', () => false)).toEqual([]);
		expect(day_log_links([], '2026-12-15', () => true)).toEqual([]);
	});
});

describe('in_day_log_folder', () => {
	it('matches paths below a log folder only', () => {
		expect(in_day_log_folder(LOGS, 'worklog/2026/2026-12-15.md')).toBe(true);
		expect(in_day_log_folder(LOGS, 'logs/dev/x.md')).toBe(true);
		expect(in_day_log_folder(LOGS, 'worklog-old/2026/2026-12-15.md')).toBe(false);
		expect(in_day_log_folder(LOGS, 'journal/2026/2026-12-15.md')).toBe(false);
	});
});
