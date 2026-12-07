import { describe, expect, it } from 'vitest';
import { calendar_years, count_by_year, month_of, month_weeks, on_this_day, shift_month } from './calendar';

describe('shift_month', () => {
	it('moves across year ends', () => {
		expect(shift_month('2026-12', 1)).toBe('2027-01');
		expect(shift_month('2026-01', -1)).toBe('2025-12');
		expect(shift_month('2026-05', 0)).toBe('2026-05');
		expect(shift_month('2026-05', -17)).toBe('2024-12');
	});

	it('gives the month of a date', () => {
		expect(month_of('2026-12-07')).toBe('2026-12');
	});
});

describe('month_weeks', () => {
	it('starts on Monday', () => {
		// 1 Dec 2026 is a Tuesday.
		const weeks = month_weeks('2026-12', 1);
		expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
		expect(weeks[weeks.length - 1]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
		expect(weeks).toHaveLength(5);
	});

	it('starts on Sunday', () => {
		const weeks = month_weeks('2026-12', 0);
		expect(weeks[0]?.slice(0, 3)).toEqual([null, null, '2026-12-01']);
	});

	it('handles February in leap years and a month starting on the week start', () => {
		// 1 Feb 2027 is a Monday, 28 days: exactly four rows.
		expect(month_weeks('2027-02', 1)).toHaveLength(4);
		expect(month_weeks('2028-02', 1).flat().filter(Boolean)).toHaveLength(29);
	});
});

describe('calendar_years', () => {
	it('runs from today down to the oldest entry, gaps included', () => {
		expect(calendar_years(['2026-01-01', '2022-03-04'], '2026-12-07')).toEqual([2026, 2025, 2024, 2023, 2022]);
	});

	it('shows the current year without entries and later years with entries', () => {
		expect(calendar_years([], '2026-12-07')).toEqual([2026]);
		expect(calendar_years(['2027-01-02'], '2026-12-07')).toEqual([2027, 2026]);
	});

	it('counts entries per year', () => {
		expect(count_by_year(['2026-01-01', '2026-02-01', '2025-01-01'])).toEqual(new Map([[2026, 2], [2025, 1]]));
	});
});

describe('on_this_day', () => {
	const entries = [{ date: '2026-12-07' }, { date: '2023-12-07' }, { date: '2025-12-07' }, { date: '2025-12-08' }];

	it('finds the same day in earlier years, newest first', () => {
		expect(on_this_day(entries, '2026-12-07').map((e) => e.date)).toEqual(['2025-12-07', '2023-12-07']);
	});

	it('is empty without matches', () => {
		expect(on_this_day(entries, '2026-01-01')).toEqual([]);
	});
});
