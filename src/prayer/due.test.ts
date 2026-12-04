import { describe, expect, it } from 'vitest';
import { add_months, weekday } from '../shared/dates';
import { parse_cycle } from './cycle';
import { is_due, next_due } from './due';

const cycle = (raw: string) => parse_cycle(raw)!;

describe('dates', () => {
	it('adds calendar months, clamping the day', () => {
		expect(add_months('2026-01-31', 1)).toBe('2026-02-28');
		expect(add_months('2026-11-15', 2)).toBe('2027-01-15');
	});

	it('gives the weekday', () => {
		expect(weekday('2026-12-04')).toBe(5); // Friday
	});
});

describe('next_due / is_due', () => {
	it('is due when never prayed', () => {
		expect(next_due(cycle('1w'), null)).toBeNull();
		expect(is_due(cycle('1w'), null, '2026-12-04')).toBe(true);
	});

	it('adds intervals', () => {
		expect(next_due(cycle('3d'), '2026-12-04')).toBe('2026-12-07');
		expect(next_due(cycle('2w'), '2026-12-04')).toBe('2026-12-18');
		expect(next_due(cycle('1m'), '2026-12-04')).toBe('2027-01-04');
		expect(is_due(cycle('1w'), '2026-11-27', '2026-12-04')).toBe(true);
		expect(is_due(cycle('1w'), '2026-11-28', '2026-12-04')).toBe(false);
	});

	it('finds the next listed weekday after the last prayer', () => {
		// 2026-12-04 is a Friday.
		expect(next_due(cycle('mon, thu'), '2026-12-04')).toBe('2026-12-07');
		expect(next_due(cycle('fri'), '2026-12-04')).toBe('2026-12-11');
		expect(is_due(cycle('mon, thu'), '2026-11-30', '2026-12-04')).toBe(true); // Thursday missed
		expect(is_due(cycle('mon, thu'), '2026-12-03', '2026-12-04')).toBe(false);
	});
});
