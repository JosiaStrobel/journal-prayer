import { describe, expect, it } from 'vitest';
import { day_log_links, day_log_of, in_day_log_folder, log_dates } from './day_logs';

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

describe('day_log_of', () => {
	it('finds the log and date of a day file', () => {
		expect(day_log_of(LOGS, 'logs/dev/2026/2026-12-15.md')).toEqual({ log: LOGS[2], date: '2026-12-15' });
	});

	it('ignores other files and logs without folder', () => {
		expect(day_log_of(LOGS, 'worklog/2026-12-15.md')).toBeNull();
		expect(day_log_of(LOGS, 'worklog/2025/2026-12-15.md')).toBeNull();
		expect(day_log_of(LOGS, 'journal/2026/2026-12-15.md')).toBeNull();
		expect(day_log_of(LOGS, '/2026/2026-12-15.md')).toBeNull();
	});
});

describe('log_dates', () => {
	it('returns the sorted dates of day files of the folder only', () => {
		const paths = [
			'worklog/2026/2026-12-15.md',
			'worklog/2025/2025-12-31.md',
			'worklog/2026/notes.md',
			'worklog/2026/2026-12-14.md',
			'logs/dev/2026/2026-12-13.md',
		];
		expect(log_dates('worklog', paths)).toEqual(['2025-12-31', '2026-12-14', '2026-12-15']);
	});
});
