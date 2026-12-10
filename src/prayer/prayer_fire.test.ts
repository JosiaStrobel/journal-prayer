import { describe, expect, it } from 'vitest';
import { fire_level, fire_size_px, prayer_days } from './prayer_fire';

const req = (fields: Partial<Record<'created' | 'answered_on' | 'archived_on' | 'ask_on' | 'deadline', string>> = {}, prayed_before = 0) => ({
	created: null,
	answered_on: null,
	archived_on: null,
	ask_on: null,
	deadline: null,
	prayed_before,
	...fields,
});

const DATES = ['2026-12-01', '2026-12-03', '2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10'];

describe('prayer_days', () => {
	it('counts each day once, all days without created', () => {
		expect(prayer_days(DATES, req(), '2026-12-10')).toBe(5);
	});

	it('starts at created, including that day', () => {
		expect(prayer_days(DATES, req({ created: '2026-12-03' }), '2026-12-10')).toBe(4);
	});

	it('ends at the earliest closing date, including that day', () => {
		expect(prayer_days(DATES, req({ answered_on: '2026-12-05' }), '2026-12-10')).toBe(3);
		expect(prayer_days(DATES, req({ archived_on: '2026-12-08', ask_on: '2026-12-03' }), '2026-12-10')).toBe(2);
		expect(prayer_days(DATES, req({ created: '2026-12-02', deadline: '2026-12-08' }), '2026-12-10')).toBe(3);
	});

	it('ignores dates after today', () => {
		expect(prayer_days(DATES, req(), '2026-12-07')).toBe(3);
	});

	it('adds the days prayed before the log', () => {
		expect(prayer_days(DATES, req({ created: '2026-12-05' }, 40), '2026-12-10')).toBe(43);
		expect(prayer_days([], req({}, 7), '2026-12-10')).toBe(7);
	});

	it('is 0 without prayers or for a request created later', () => {
		expect(prayer_days([], req(), '2026-12-10')).toBe(0);
		expect(prayer_days(DATES, req({ created: '2026-12-11' }), '2026-12-12')).toBe(0);
	});
});

describe('fire_level', () => {
	it('grows at 1, 3, 7, 15, 30, 60 and 120 days', () => {
		expect([0, 1, 2, 3, 6, 7, 14, 15, 29, 30, 59, 60, 119, 120, 500].map(fire_level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7]);
	});
});

describe('fire_size_px', () => {
	it('grows with the square root up to 120 days, then by 0.1 px a day', () => {
		expect([0, 1, 3, 7, 15, 30, 60, 120].map(fire_size_px)).toEqual([0, 12.2, 13.8, 15.8, 18.5, 22, 27, 34]);
		expect(fire_size_px(170)).toBe(39);
		expect(fire_size_px(485)).toBe(70.5);
	});

	it('meets smoothly at 120 days', () => {
		expect(fire_size_px(121) - fire_size_px(120)).toBeCloseTo(0.1, 1);
		expect(fire_size_px(120) - fire_size_px(119)).toBeCloseTo(0.1, 1);
	});
});
