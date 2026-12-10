import { describe, expect, it } from 'vitest';
import { fire_level, prayer_days } from './prayer_fire';

const req = (fields: Partial<Record<'created' | 'answered_on' | 'archived_on' | 'ask_on' | 'deadline', string>> = {}) => ({
	created: null,
	answered_on: null,
	archived_on: null,
	ask_on: null,
	deadline: null,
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

	it('is 0 without prayers or for a request created later', () => {
		expect(prayer_days([], req(), '2026-12-10')).toBe(0);
		expect(prayer_days(DATES, req({ created: '2026-12-11' }), '2026-12-12')).toBe(0);
	});
});

describe('fire_level', () => {
	it('grows at 1, 3, 7, 15, 30 and 60 days', () => {
		expect([0, 1, 2, 3, 6, 7, 14, 15, 29, 30, 59, 60, 500].map(fire_level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
	});
});
