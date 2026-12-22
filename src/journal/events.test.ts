import { describe, expect, it } from 'vitest';
import { affects_event_folder, collect_events, dated_in_event, event_day, event_days, event_file_name, event_length, event_note_text, event_span, events_on, in_event_folder, is_long_event, parse_event } from './events';

const P = 'Journal/events/Freizeit.md';

describe('parse_event', () => {
	it('reads start, end and title', () => {
		expect(parse_event(P, { 'event-start': '2026-07-14', 'event-end': '2026-07-20', title: ' Freizeit Schweden ' })).toEqual({
			path: P,
			name: 'Freizeit Schweden',
			start: '2026-07-14',
			end: '2026-07-20',
		});
	});

	it('falls back to the file name', () => {
		expect(parse_event(P, { 'event-start': '2026-07-14' })?.name).toBe('Freizeit');
		expect(parse_event('Journal/events/a.b.md', { 'event-start': '2026-07-14', title: '  ' })?.name).toBe('a.b');
		expect(parse_event('x/Name', { 'event-start': '2026-07-14', title: 3 })?.name).toBe('Name');
	});

	it('makes a one-day event without a valid later end', () => {
		for (const end of [undefined, '', 'soon', '2026-02-30', '2026-07-14', '2026-07-01', 20260720]) {
			expect(parse_event(P, { 'event-start': '2026-07-14', 'event-end': end })?.end).toBe('2026-07-14');
		}
	});

	it('trims the dates', () => {
		expect(parse_event(P, { 'event-start': ' 2026-07-14 ', 'event-end': '2026-07-15 ' })).toMatchObject({
			start: '2026-07-14',
			end: '2026-07-15',
		});
	});

	it('ignores notes without a valid start', () => {
		expect(parse_event(P, undefined)).toBeNull();
		expect(parse_event(P, {})).toBeNull();
		expect(parse_event(P, { 'event-start': '14.07.2026' })).toBeNull();
		expect(parse_event(P, { 'event-start': '2026-13-01' })).toBeNull();
		expect(parse_event(P, { 'event-start': null, 'event-end': '2026-07-20' })).toBeNull();
	});
});

describe('in_event_folder', () => {
	it('matches markdown notes below the folder', () => {
		expect(in_event_folder('Journal/events', P)).toBe(true);
		expect(in_event_folder('Journal/events', 'Journal/events/2026/Urlaub.md')).toBe(true);
		expect(in_event_folder('Journal/events', 'Journal/events/foto.jpg')).toBe(false);
		expect(in_event_folder('Journal/events', 'Journal/events-old/a.md')).toBe(false);
		expect(in_event_folder('Journal/events', 'Journal/2026/2026-07-14.md')).toBe(false);
		expect(in_event_folder('', 'a.md')).toBe(false);
	});
});

const WEEK = { path: 'w.md', name: 'Woche', start: '2026-12-28', end: '2027-01-03' };
const DAY = { path: 'd.md', name: 'Tag', start: '2026-12-31', end: '2026-12-31' };

describe('event_length / event_days', () => {
	it('counts days across month and year ends', () => {
		expect(event_length(WEEK)).toBe(7);
		expect(event_days(WEEK)).toEqual([
			'2026-12-28',
			'2026-12-29',
			'2026-12-30',
			'2026-12-31',
			'2027-01-01',
			'2027-01-02',
			'2027-01-03',
		]);
		expect(event_length(DAY)).toBe(1);
		expect(event_days(DAY)).toEqual(['2026-12-31']);
	});

	it('is not shifted by daylight saving time', () => {
		expect(event_length({ path: '', name: '', start: '2026-03-28', end: '2026-03-30' })).toBe(3);
		expect(event_days({ path: '', name: '', start: '2026-10-24', end: '2026-10-26' })).toEqual([
			'2026-10-24',
			'2026-10-25',
			'2026-10-26',
		]);
	});
});

describe('event_day', () => {
	it('gives the position inside the event', () => {
		expect(event_day(WEEK, '2026-12-28')).toEqual({ n: 1, total: 7 });
		expect(event_day(WEEK, '2027-01-03')).toEqual({ n: 7, total: 7 });
		expect(event_day(DAY, '2026-12-31')).toEqual({ n: 1, total: 1 });
	});

	it('returns null outside', () => {
		expect(event_day(WEEK, '2026-12-27')).toBeNull();
		expect(event_day(WEEK, '2027-01-04')).toBeNull();
	});
});

describe('events_on', () => {
	const LATER = { path: 'b.md', name: 'Besuch', start: '2026-12-30', end: '2027-01-01' };
	const SAME = { path: 'a.md', name: 'Besuch', start: '2026-12-30', end: '2026-12-30' };

	it('returns overlapping events sorted by start, name, path', () => {
		expect(events_on([DAY, LATER, WEEK, SAME], '2026-12-31')).toEqual([WEEK, LATER, DAY]);
		expect(events_on([DAY, LATER, WEEK, SAME], '2026-12-30')).toEqual([WEEK, SAME, LATER]);
	});

	it('includes first and last day and nothing outside', () => {
		expect(events_on([WEEK], '2026-12-28')).toEqual([WEEK]);
		expect(events_on([WEEK], '2027-01-03')).toEqual([WEEK]);
		expect(events_on([WEEK, DAY], '2027-01-04')).toEqual([]);
	});

	it('does not change the input order', () => {
		const list = [DAY, WEEK];
		events_on(list, '2026-12-31');
		expect(list).toEqual([DAY, WEEK]);
	});
});

describe('is_long_event', () => {
	it('is true above 31 days', () => {
		expect(is_long_event({ path: '', name: '', start: '2026-01-01', end: '2026-01-31' })).toBe(false);
		expect(is_long_event({ path: '', name: '', start: '2026-01-01', end: '2026-02-01' })).toBe(true);
		expect(is_long_event(DAY)).toBe(false);
	});
});

describe('event_span', () => {
	const TERM = { path: 't.md', name: 'Semester', start: '2026-10-01', end: '2027-01-28' };

	it('gives the day numbers inside a month', () => {
		expect(event_span(TERM, '2026-11-01', '2026-11-30')).toEqual({ first: 32, last: 61, total: 120 });
		expect(event_span(TERM, '2026-10-01', '2026-10-31')).toEqual({ first: 1, last: 31, total: 120 });
		expect(event_span(TERM, '2027-01-01', '2027-01-31')).toEqual({ first: 93, last: 120, total: 120 });
	});

	it('returns null outside', () => {
		expect(event_span(TERM, '2026-09-01', '2026-09-30')).toBeNull();
		expect(event_span(TERM, '2027-02-01', '2027-02-28')).toBeNull();
	});
});

describe('collect_events', () => {
	it('parses notes in the folder only and sorts them', () => {
		const front: Record<string, Record<string, unknown>> = {
			'E/b.md': { 'event-start': '2026-07-01' },
			'E/a.md': { 'event-start': '2026-07-01' },
			'E/sub/c.md': { 'event-start': '2026-06-01', 'event-end': '2026-06-03' },
			'E/none.md': { title: 'No event' },
			'Other/d.md': { 'event-start': '2026-01-01' },
		};
		expect(collect_events('E', [...Object.keys(front), 'E/missing.md'], (p) => front[p]).map((e) => e.path)).toEqual([
			'E/sub/c.md',
			'E/a.md',
			'E/b.md',
		]);
	});
});

describe('affects_event_folder', () => {
	it('matches notes inside, the folder itself and its parents', () => {
		expect(affects_event_folder('Journal/events', 'Journal/events/a.md')).toBe(true);
		expect(affects_event_folder('Journal/events', 'Journal/events')).toBe(true);
		expect(affects_event_folder('Journal/events', 'Journal')).toBe(true);
		expect(affects_event_folder('Journal/events', 'Journal/2026/2026-07-14.md')).toBe(false);
		expect(affects_event_folder('Journal/events', 'Journal/events-old')).toBe(false);
		expect(affects_event_folder('', 'a.md')).toBe(false);
	});
});

describe('dated_in_event', () => {
	it('keeps items inside the event, oldest first', () => {
		const items = [{ date: '2027-01-04' }, { date: '2027-01-03' }, { date: '2026-12-27' }, { date: '2026-12-28' }, { date: '2026-12-31' }];
		expect(dated_in_event(items, WEEK).map((i) => i.date)).toEqual(['2026-12-28', '2026-12-31', '2027-01-03']);
		expect(dated_in_event([], WEEK)).toEqual([]);
	});
});

describe('event_file_name', () => {
	it('keeps readable names', () => {
		expect(event_file_name('Freizeit Schweden 2026')).toBe('Freizeit Schweden 2026');
		expect(event_file_name('Ökumene-Tage (Köln)')).toBe('Ökumene-Tage (Köln)');
	});

	it('removes forbidden characters and leading dots', () => {
		expect(event_file_name('Urlaub: Juli/August #1 [Teil] "A|B"?')).toBe('Urlaub Juli August 1 Teil A B');
		expect(event_file_name('  ..hidden  ')).toBe('hidden');
		expect(event_file_name(' / ')).toBe('Event');
	});
});

describe('event_note_text', () => {
	it('writes start and end, title only when needed', () => {
		expect(event_note_text('Freizeit', 'Freizeit', '2026-07-14', '2026-07-20')).toBe(
			'---\nevent-start: 2026-07-14\nevent-end: 2026-07-20\n---\n',
		);
		expect(event_note_text('Urlaub: Juli', 'Urlaub Juli', '2026-07-14', null)).toBe(
			'---\ntitle: "Urlaub: Juli"\nevent-start: 2026-07-14\n---\n',
		);
	});

	it('drops an end that is not after the start', () => {
		expect(event_note_text('A', 'A', '2026-07-14', '2026-07-14')).toBe('---\nevent-start: 2026-07-14\n---\n');
		expect(event_note_text('A', 'A', '2026-07-14', '2026-07-01')).toBe('---\nevent-start: 2026-07-14\n---\n');
	});
});
