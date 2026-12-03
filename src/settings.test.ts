import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parse_settings } from './settings';

describe('parse_settings', () => {
	it('returns defaults for missing data', () => {
		expect(parse_settings(null)).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps valid values and drops invalid ones', () => {
		expect(parse_settings({ exampleFlag: true }).exampleFlag).toBe(true);
		expect(parse_settings({ exampleFlag: 'yes' }).exampleFlag).toBe(false);
	});
});
