import { describe, expect, it } from 'vitest';
import { prayer_file_name, prayer_title, strip_title_template, unique_name } from './note_name';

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

describe('prayer_title', () => {
	it('fills in the name', () => {
		expect(prayer_title('Gebet: {name}', ' Anna ')).toBe('Gebet: Anna');
		expect(prayer_title('{name} (Gebet)', 'Bob')).toBe('Bob (Gebet)');
	});
});

describe('strip_title_template', () => {
	const templates = ['Gebet: {name}', 'Prayer: {name}', '{name} (Gebet)'];

	it('removes the text around the name', () => {
		expect(strip_title_template('Gebet: Anna', templates)).toBe('Anna');
		expect(strip_title_template('Prayer: Bob', templates)).toBe('Bob');
		expect(strip_title_template('Carl (Gebet)', templates)).toBe('Carl');
	});

	it('keeps other titles, a bare prefix and titles for a bare placeholder', () => {
		expect(strip_title_template('Gemeinde', templates)).toBe('Gemeinde');
		expect(strip_title_template('Gebet: ', templates)).toBe('Gebet: ');
		expect(strip_title_template('Anna', ['{name}'])).toBe('Anna');
	});
});
