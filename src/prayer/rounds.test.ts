import { describe, expect, it } from 'vitest';
import { days_between } from '../shared/dates';
import { fade_days, fade_level, round_age, round_state } from './rounds';

const m = (key: string, ...dates: string[]) => ({ key, dates });

describe('days_between', () => {
	it('counts calendar days, also across a DST change', () => {
		expect(days_between('2026-12-01', '2026-12-09')).toBe(8);
		expect(days_between('2026-03-28', '2026-03-30')).toBe(2);
		expect(days_between('2026-12-09', '2026-12-01')).toBe(-8);
	});
});

describe('round_state', () => {
	it('has no round without prayers', () => {
		const s = round_state([m('a'), m('b')], '2026-12-09');
		expect(s.start).toBeNull();
		expect(s.open).toEqual(['a', 'b']);
		expect(s.done.size).toBe(0);
		expect(s.complete).toBe(false);
	});

	it('keeps a round open until everyone was prayed for', () => {
		const s = round_state([m('a', '2026-12-01'), m('b', '2026-12-01'), m('c', '2026-12-01', '2026-12-05')], '2026-12-09');
		// all three prayed on 12-01 → first round was that day, the next one runs since 12-02
		expect(s.start).toBe('2026-12-02');
		expect(s.open).toEqual(['a', 'b']);
		expect([...s.done]).toEqual(['c']);
		expect(s.previous_days).toBe(1);
	});

	it('starts the next round the day after the last one ended', () => {
		const members = [m('a', '2026-12-01', '2026-12-04'), m('b', '2026-12-01', '2026-12-06'), m('c', '2026-12-01')];
		const s = round_state(members, '2026-12-09');
		expect(s.start).toBe('2026-12-02');
		expect([...s.done].sort()).toEqual(['a', 'b']);
		expect(s.open).toEqual(['c']);
		expect(s.previous_days).toBe(1);
	});

	it('measures the length of the last completed round', () => {
		const members = [m('a', '2026-11-01', '2026-11-05', '2026-11-20'), m('b', '2026-11-01', '2026-11-10')];
		const s = round_state(members, '2026-12-09');
		// round 11-01 (1 day), round 11-02 … 11-10 (9 days), current since 11-11
		expect(s.start).toBe('2026-11-11');
		expect(s.previous_days).toBe(9);
		expect(s.open).toEqual(['b']);
	});

	it('reports a round completed today, next starts tomorrow', () => {
		const s = round_state([m('a', '2026-12-01', '2026-12-03'), m('b', '2026-12-01', '2026-12-09')], '2026-12-09');
		expect(s.start).toBe('2026-12-02');
		expect(s.complete).toBe(true);
		expect(s.open).toEqual([]);
	});

	it('puts a never prayed member into the running round', () => {
		// a alone completes rounds 12-01 and 12-02 … 12-05; new does not block them
		const s = round_state([m('a', '2026-12-01', '2026-12-05'), m('new')], '2026-12-09');
		expect(s.start).toBe('2026-12-06');
		expect(s.previous_days).toBe(4);
		expect(s.open).toEqual(['a', 'new']);
	});

	it('does not count a round as complete while a member was never prayed for', () => {
		const s = round_state([m('a', '2026-12-01', '2026-12-09'), m('new')], '2026-12-09');
		expect(s.complete).toBe(false);
		expect(s.open).toEqual(['new']);
	});

	it('does not merge finished rounds when a new member is prayed for the first time', () => {
		const before = [m('a', '2026-11-01', '2026-11-05', '2026-11-12'), m('b', '2026-11-01', '2026-11-04')];
		const s1 = round_state(before, '2026-12-09');
		const s2 = round_state([...before, m('new', '2026-11-20')], '2026-12-09');
		expect(s2.start).toBe(s1.start);
		expect(s2.previous_days).toBe(s1.previous_days);
		expect(s2.done.has('new')).toBe(true);
		expect(s2.open).toEqual(s1.open);
	});

	it('ignores dates after today and duplicates', () => {
		const s = round_state([m('a', '2026-12-01', '2026-12-01', '2027-01-01'), m('b', '2026-12-01')], '2026-12-09');
		expect(s.start).toBe('2026-12-02');
		expect(s.open).toEqual(['a', 'b']);
	});
});

describe('fade', () => {
	it('uses the last round with a minimum, else four weeks', () => {
		expect(fade_days(null)).toBe(28);
		expect(fade_days(2)).toBe(7);
		expect(fade_days(40)).toBe(40);
	});

	it('fades from 0 to 4 over the duration', () => {
		expect(fade_level('2026-12-09', '2026-12-09', 28)).toBe(0);
		expect(fade_level('2026-12-02', '2026-12-09', 28)).toBe(1);
		expect(fade_level('2026-11-18', '2026-12-09', 28)).toBe(3);
		expect(fade_level('2026-11-01', '2026-12-09', 28)).toBe(4);
		expect(fade_level(null, '2026-12-09', 28)).toBe(4);
	});
});

describe('round_age', () => {
	it('picks a readable unit', () => {
		expect(round_age(0)).toEqual({ unit: 'today', count: 0 });
		expect(round_age(1)).toEqual({ unit: 'day', count: 1 });
		expect(round_age(13)).toEqual({ unit: 'days', count: 13 });
		expect(round_age(20)).toEqual({ unit: 'weeks', count: 2 });
		expect(round_age(59)).toEqual({ unit: 'weeks', count: 8 });
		expect(round_age(95)).toEqual({ unit: 'months', count: 3 });
	});
});
