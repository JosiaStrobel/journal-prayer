import { describe, expect, it } from 'vitest';
import { format_cycle, parse_cycle } from './cycle';

describe('parse_cycle', () => {
	it('reads intervals', () => {
		expect(parse_cycle('1w')).toEqual({ kind: 'interval', count: 1, unit: 'w' });
		expect(parse_cycle(' 3D ')).toEqual({ kind: 'interval', count: 3, unit: 'd' });
		expect(parse_cycle('2 m')).toEqual({ kind: 'interval', count: 2, unit: 'm' });
	});

	it('reads weekdays, sorted from Monday without duplicates', () => {
		expect(parse_cycle('thu, mon')).toEqual({ kind: 'weekdays', days: [1, 4] });
		expect(parse_cycle('Sun mon,mon')).toEqual({ kind: 'weekdays', days: [1, 0] });
	});

	it('rejects invalid values', () => {
		for (const raw of ['', '0d', '1y', 'mo, do', 'mon, x', 7, null]) expect(parse_cycle(raw)).toBeNull();
	});
});

describe('format_cycle', () => {
	it('writes the normal form', () => {
		expect(format_cycle(parse_cycle('2W')!)).toBe('2w');
		expect(format_cycle(parse_cycle('sun thu mon')!)).toBe('mon, thu, sun');
	});
});
