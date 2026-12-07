import { describe, expect, it } from 'vitest';
import { split_date_format } from './date_format';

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
