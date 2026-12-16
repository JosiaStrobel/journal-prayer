import { describe, expect, it } from 'vitest';
import { night_yesterday } from './night';

describe('night_yesterday', () => {
	it('gives yesterday before 4:00, also across month and year ends', () => {
		expect(night_yesterday(new Date(2026, 11, 16, 0, 0))).toBe('2026-12-15');
		expect(night_yesterday(new Date(2026, 11, 16, 3, 59))).toBe('2026-12-15');
		expect(night_yesterday(new Date(2027, 0, 1, 1, 30))).toBe('2026-12-31');
	});

	it('gives null from 4:00 on', () => {
		expect(night_yesterday(new Date(2026, 11, 16, 4, 0))).toBeNull();
		expect(night_yesterday(new Date(2026, 11, 16, 23, 59))).toBeNull();
	});
});
