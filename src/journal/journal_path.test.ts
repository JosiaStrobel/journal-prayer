import { describe, expect, it } from 'vitest';
import { add_days, format_date, is_date, journal_date, journal_path } from './journal_path';

describe('dates', () => {
	it('formats the local date', () => {
		expect(format_date(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
	});

	it('validates calendar dates', () => {
		expect(is_date('2028-02-29')).toBe(true);
		expect(is_date('2026-02-29')).toBe(false);
		expect(is_date('2026-1-05')).toBe(false);
	});

	it('adds days across month and year boundaries', () => {
		expect(add_days('2026-12-31', 1)).toBe('2027-01-01');
		expect(add_days('2026-03-01', -1)).toBe('2026-02-28');
	});
});

describe('journal paths', () => {
	it('builds the path of a date', () => {
		expect(journal_path('Journal', '2026-12-03')).toBe('Journal/2026/2026-12-03.md');
	});

	it('reads the date back and rejects other paths', () => {
		expect(journal_date('Journal', 'Journal/2026/2026-12-03.md')).toBe('2026-12-03');
		expect(journal_date('Journal', 'Journal/2025/2026-12-03.md')).toBeNull();
		expect(journal_date('Journal', 'Journal/2026-12-03.md')).toBeNull();
		expect(journal_date('Journal', 'Other/2026/2026-12-03.md')).toBeNull();
		expect(journal_date('Journal', 'Journal/2026/2026-12-03 Notiz.md')).toBeNull();
		expect(journal_date('Journal', 'Journal/2026/2026-12-03.canvas')).toBeNull();
	});
});
