import { describe, expect, it } from 'vitest';
import { parse_event } from '../journal/events';
import { find_sections } from '../journal/sections';
import { parse_cycle } from '../prayer/cycle';
import { parse_impressions } from '../prayer/impressions';
import { parse_log } from '../prayer/prayer_log';
import { parse_requests } from '../prayer/requests';
import { DEFAULT_SETTINGS, parse_settings } from '../settings';
import { render_format } from './format';

/** Body lines of the first fenced block (```markdown) whose body contains `marker`. */
function example(text: string, marker: string): string[] {
	const blocks = [...text.matchAll(/^( *)```markdown\n([\s\S]*?)^\1```$/gm)];
	const block = blocks.find((m) => m[2]!.includes(marker));
	if (!block) throw new Error(`no example with ${marker}`);
	const indent = block[1]!.length;
	return block[2]!.split('\n').slice(0, -1).map((l) => l.slice(indent));
}

describe('render_format', () => {
	const text = render_format(DEFAULT_SETTINGS);

	it('is stable and ends with a newline', () => {
		expect(render_format(DEFAULT_SETTINGS)).toBe(text);
		expect(text.endsWith('\n')).toBe(true);
	});

	it('lists every configured section with id and heading', () => {
		for (const s of DEFAULT_SETTINGS.sections) expect(text).toContain(`| \`${s.id}\` | \`${s.heading}\` |`);
	});

	it('has examples that the parsers accept', () => {
		const journal = example(text, 'journal-schema');
		expect(find_sections(journal, DEFAULT_SETTINGS.sections).map((s) => s.id)).toEqual(['dream', 'thoughts']);
		const note = example(text, 'prayer-schema');
		const requests = parse_requests(note);
		expect(requests.map((r) => [r.state, r.created, r.answered_on ?? r.archived_on ?? r.ask_on])).toEqual([
			['open', '2026-12-03', null],
			['ask', '2026-11-20', '2026-12-02'],
			['answered', '2026-10-01', '2026-12-03'],
			['archived', '2026-09-01', '2026-12-05'],
		]);
		expect(requests[0]!.deadline).toBe('2027-02-15');
		expect(requests[2]!.notes).toEqual(['- ✅ 2026-12-03 Starts on 1 January']);
		expect(requests[0]!.text).toBe('Exam in February\n- especially maths');
		expect(requests[0]!.notes).toEqual(['- 🔄 2026-12-06 Started studying with a friend']);
		expect(parse_impressions(note).map((i) => [i.date, i.share])).toEqual([
			['2026-12-05', 'none'],
			['2026-12-06', 'open'],
		]);
		expect(parse_cycle(note.find((l) => l.startsWith('prayer-cycle:'))!.slice(13))).not.toBeNull();
		const front = Object.fromEntries(
			example(text, 'event-start')
				.filter((l) => /^[a-z-]+: /.test(l))
				.map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2).replace(/^"(.*)"$/, '$1')]),
		);
		expect(parse_event('Journal/events/Freizeit Schweden.md', front)).toEqual({
			path: 'Journal/events/Freizeit Schweden.md',
			name: 'Freizeit: Schweden',
			start: '2026-07-14',
			end: '2026-07-20',
		});
		const log = parse_log(example(text, 'prayer-log-schema').join('\n'));
		expect(log.map((e) => e.link)).toEqual(['prayer_anna', 'prayer_gemeinde']);
	});

	it('follows folders, sections and lists from the settings', () => {
		const settings = parse_settings({
			journalFolder: 'Tagebuch',
			eventFolder: 'Tagebuch/Ereignisse',
			prayerFolder: 'Gebet',
			prayerLogFolder: 'Gebet-Log',
			prayerLists: ['A|B'],
			prayerTitle: '{name} (Gebet)',
			sections: [{ id: 'notes', heading: 'Notizen', hint: 'x | y' }],
		});
		const custom = render_format(settings);
		expect(custom).toContain('`Tagebuch/YYYY/YYYY-MM-DD.md`');
		expect(custom).toContain('`Tagebuch/Ereignisse/<name>.md`');
		expect(custom).toContain('`Gebet/prayer_<name>.md`');
		expect(custom).toContain('`Gebet-Log/<device>.md`');
		expect(custom).toContain('`A\\|B`');
		expect(custom).toContain('template `{name} (Gebet)`');
		expect(custom).toContain('| `notes` | `Notizen` | x \\| y |');
		// Without `bible` and `prayer` sections the plugin writes no such lines.
		expect(custom).not.toContain('Gelesen');
		expect(custom).not.toContain('✅ Erhört');
		expect(custom).not.toContain('🔄 [[');
	});
});
