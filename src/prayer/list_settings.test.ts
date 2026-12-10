import { describe, expect, it } from 'vitest';
import { add_list, can_move_list, move_list, remove_list, rename_list } from './list_settings';

const settings = { prayerLists: ['Familie', 'Freunde', 'Mission'], pausedLists: ['Freunde'] };

describe('add_list', () => {
	it('appends a new name', () => {
		expect(add_list(['A'], ' B ')).toEqual(['A', 'B']);
	});

	it('rejects empty and existing names', () => {
		expect(add_list(['A'], '  ')).toBeNull();
		expect(add_list(['A'], 'A')).toBeNull();
	});
});

describe('rename_list', () => {
	it('keeps position and paused state', () => {
		expect(rename_list(settings, 'Freunde', ' Gute Freunde ')).toEqual({
			prayerLists: ['Familie', 'Gute Freunde', 'Mission'],
			pausedLists: ['Gute Freunde'],
		});
	});

	it('leaves lists that are not configured out of the settings', () => {
		expect(rename_list(settings, 'Import', 'Neu')).toEqual(settings);
	});

	it('rejects empty names and names of other lists', () => {
		expect(rename_list(settings, 'Familie', '')).toBeNull();
		expect(rename_list(settings, 'Familie', 'Mission')).toBeNull();
		expect(rename_list(settings, 'Familie', 'Familie')).toEqual(settings);
	});
});

describe('move_list', () => {
	it('swaps with the neighbour', () => {
		expect(move_list(settings.prayerLists, 'Freunde', -1)).toEqual(['Freunde', 'Familie', 'Mission']);
		expect(move_list(settings.prayerLists, 'Freunde', 1)).toEqual(['Familie', 'Mission', 'Freunde']);
	});

	it('stays at the edges', () => {
		expect(can_move_list(settings.prayerLists, 'Familie', -1)).toBe(false);
		expect(can_move_list(settings.prayerLists, 'Mission', 1)).toBe(false);
		expect(move_list(settings.prayerLists, 'Mission', 1)).toEqual(settings.prayerLists);
	});

	it('adds lists that are not configured', () => {
		expect(move_list(settings.prayerLists, 'Import', -1)).toEqual(['Familie', 'Freunde', 'Import', 'Mission']);
		expect(move_list(settings.prayerLists, 'Import', 1)).toEqual(['Familie', 'Freunde', 'Mission', 'Import']);
		expect(can_move_list([], 'Import', -1)).toBe(false);
		expect(move_list([], 'Import', 1)).toEqual(['Import']);
	});
});

describe('remove_list', () => {
	it('removes the list and its paused state', () => {
		expect(remove_list(settings, 'Freunde')).toEqual({ prayerLists: ['Familie', 'Mission'], pausedLists: [] });
	});
});
