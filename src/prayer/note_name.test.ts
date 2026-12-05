import { describe, expect, it } from 'vitest';
import { prayer_file_name, strip_title_prefix, unique_name } from './note_name';

describe('prayer_file_name', () => {
	it('builds lower case ASCII names', () => {
		expect(prayer_file_name('Anna')).toBe('prayer_anna');
		expect(prayer_file_name('Jürgen Müller-Weiß')).toBe('prayer_juergen_mueller_weiss');
		expect(prayer_file_name('  Gemeinde: Jugend! ')).toBe('prayer_gemeinde_jugend');
		expect(prayer_file_name('José')).toBe('prayer_jose');
	});

	it('falls back for names without letters or digits', () => {
		expect(prayer_file_name('???')).toBe('prayer');
	});
});

describe('unique_name', () => {
	it('appends a counter if taken', () => {
		const taken = new Set(['prayer_anna', 'prayer_anna_2']);
		expect(unique_name('prayer_anna', (n) => taken.has(n))).toBe('prayer_anna_3');
		expect(unique_name('prayer_ben', (n) => taken.has(n))).toBe('prayer_ben');
	});
});

describe('strip_title_prefix', () => {
	const prefixes = ['Gebet: ', 'Prayer: '];

	it('removes a known prefix', () => {
		expect(strip_title_prefix('Gebet: Anna', prefixes)).toBe('Anna');
		expect(strip_title_prefix('Prayer: Bob', prefixes)).toBe('Bob');
	});

	it('keeps other titles and a bare prefix', () => {
		expect(strip_title_prefix('Gemeinde', prefixes)).toBe('Gemeinde');
		expect(strip_title_prefix('Gebet: ', prefixes)).toBe('Gebet: ');
	});
});
