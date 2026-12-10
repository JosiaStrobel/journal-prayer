import { describe, expect, it } from 'vitest';
import { group_by_list, matches_query, pick_random_next, sort_answered } from './overview';

describe('group_by_list', () => {
	it('orders by settings, then other lists, then without list', () => {
		const items = [
			{ n: 'a', l: '' },
			{ n: 'b', l: 'Zeta' },
			{ n: 'c', l: 'Gemeinde' },
			{ n: 'd', l: 'Familie' },
			{ n: 'e', l: 'Alpha' },
			{ n: 'f', l: 'Familie' },
		];
		const groups = group_by_list(items, (i) => i.l, ['Familie', 'Freunde', 'Gemeinde']);
		expect(groups.map((g) => [g.list, g.items.map((i) => i.n).join('')])).toEqual([
			['Familie', 'df'],
			['Gemeinde', 'c'],
			['Alpha', 'e'],
			['Zeta', 'b'],
			['', 'a'],
		]);
	});

	it('keeps empty configured lists on request', () => {
		const groups = group_by_list([{ l: 'Gemeinde' }, { l: 'Alpha' }], (i) => i.l, ['Familie', 'Gemeinde'], true);
		expect(groups.map((g) => [g.list, g.items.length])).toEqual([
			['Familie', 0],
			['Gemeinde', 1],
			['Alpha', 1],
		]);
	});
});

describe('sort_answered', () => {
	it('puts newest first and undated last, keeping order of ties', () => {
		const items = [
			{ id: 'a', d: '2026-01-01' },
			{ id: 'b', d: null },
			{ id: 'c', d: '2026-12-01' },
			{ id: 'd', d: '2026-01-01' },
		];
		expect(sort_answered(items, (i) => i.d).map((i) => i.id)).toEqual(['c', 'a', 'd', 'b']);
	});
});

describe('matches_query', () => {
	const texts = ['Gebet: Anna Müller', 'Anna', 'Prüfung im Februar'];

	it('matches all with an empty query', () => {
		expect(matches_query(texts, '  ')).toBe(true);
	});

	it('ignores case and diacritics', () => {
		expect(matches_query(texts, 'MULLER')).toBe(true);
		expect(matches_query(texts, 'prufung')).toBe(true);
	});

	it('needs every word, in any of the texts', () => {
		expect(matches_query(texts, 'anna februar')).toBe(true);
		expect(matches_query(texts, 'anna mai')).toBe(false);
	});
});

describe('pick_random_next', () => {
	const items = [
		{ id: 'a', open: true },
		{ id: 'b', open: false },
		{ id: 'c', open: true },
		{ id: 'd', open: true },
	];
	const pick = (current: string, r: number): string | undefined =>
		pick_random_next(items, (i) => i.open, (i) => i.id === current, () => r)?.id;

	it('picks among open items other than the current one', () => {
		expect(pick('c', 0)).toBe('a');
		expect(pick('c', 0.99)).toBe('d');
		expect(pick('x', 0.5)).toBe('c');
	});

	it('returns null when nothing else is open', () => {
		expect(pick_random_next([{ id: 'a', open: true }], (i) => i.open, (i) => i.id === 'a')).toBeNull();
	});
});
