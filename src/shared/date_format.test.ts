import { describe, expect, it } from 'vitest';
import { split_date_format, without_year } from './date_format';

describe('split_date_format', () => {
	it('separates weekday and month names', () => {
		expect(split_date_format('dd DD.MM.YY')).toEqual([
			{ kind: 'weekday', format: 'dd' },
			{ kind: 'plain', format: ' DD.MM.YY' },
		]);
		expect(split_date_format('dddd, D. MMMM YYYY')).toEqual([
			{ kind: 'weekday', format: 'dddd' },
			{ kind: 'plain', format: ', D. ' },
			{ kind: 'month', format: 'MMMM' },
			{ kind: 'plain', format: ' YYYY' },
		]);
	});

	it('keeps escaped text and numeric tokens plain', () => {
		expect(split_date_format('[dd MMM] d M')).toEqual([{ kind: 'plain', format: '[dd MMM] d M' }]);
	});

	it('handles an empty format', () => {
		expect(split_date_format('')).toEqual([]);
	});
});

describe('without_year', () => {
	it('removes the year with its separator', () => {
		expect(without_year('dd DD.MM.YY')).toBe('dd DD.MM.');
		expect(without_year('YYYY-MM-DD')).toBe('MM-DD');
		expect(without_year('MM/DD/YYYY')).toBe('MM/DD');
		expect(without_year('dddd, D. MMMM YYYY')).toBe('dddd, D. MMMM');
		expect(without_year('D. MMM, YYYY')).toBe('D. MMM');
	});

	it('keeps escaped text and formats without year', () => {
		expect(without_year('[YY] DD.MM.')).toBe('[YY] DD.MM.');
		expect(without_year('dd DD.MM.')).toBe('dd DD.MM.');
	});
});
