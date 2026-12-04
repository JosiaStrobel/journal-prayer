import { describe, expect, it } from 'vitest';
import { add_to_log, is_newer_log, log_line, new_log, parse_log, remove_from_log } from './prayer_log';

describe('parse_log', () => {
	it('reads valid lines and skips others', () => {
		const log = `${new_log()}2026-12-03 [[prayer_anna]]\r\n2026-12-04 [[prayer/prayer_ben|Ben]]\nNotiz\n2026-12-04 Anna\n`;
		expect(parse_log(log)).toEqual([
			{ date: '2026-12-03', link: 'prayer_anna' },
			{ date: '2026-12-04', link: 'prayer/prayer_ben' },
		]);
	});

	it('does not read a newer format', () => {
		const log = '---\nprayer-log-schema: 2\n---\n2026-12-03 [[prayer_anna]]\n';
		expect(is_newer_log(log)).toBe(true);
		expect(parse_log(log)).toEqual([]);
	});
});

describe('add_to_log / remove_from_log', () => {
	it('creates a new log and appends lines', () => {
		const one = add_to_log('', log_line('2026-12-04', 'prayer_anna'));
		expect(one).toBe(`${new_log()}2026-12-04 [[prayer_anna]]\n`);
		expect(add_to_log('x', 'y')).toBe('x\ny\n');
		expect(add_to_log('a\r\n', 'y')).toBe('a\r\ny\r\n');
	});

	it('removes the last matching line only', () => {
		const log = `${new_log()}2026-12-04 [[prayer_anna]]\n2026-12-03 [[prayer_anna]]\n2026-12-04 [[prayer_anna]]\n`;
		const result = remove_from_log(log, '2026-12-04', (l) => l === 'prayer_anna');
		expect(result).toBe(`${new_log()}2026-12-04 [[prayer_anna]]\n2026-12-03 [[prayer_anna]]\n`);
		expect(remove_from_log(log, '2026-12-05', () => true)).toBe(log);
	});
});
