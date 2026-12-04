import { describe, expect, it } from 'vitest';
import { group_by_list } from './overview';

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
});
