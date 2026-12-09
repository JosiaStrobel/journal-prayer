import { describe, expect, it } from 'vitest';
import { prayer_note_text } from './prayer_note';

describe('prayer_note_text', () => {
	it('writes the frontmatter of a person note', () => {
		const text = prayer_note_text({
			title: 'Gebet: Anna',
			subject: '[[2026111113190001]]',
			list: 'Familie',
			cycle: 'mon, thu',
		});
		expect(text).toBe(
			[
				'---',
				'title: "Gebet: Anna"',
				'aliases:',
				'  - "Gebet: Anna"',
				'prayer-schema: 1',
				'prayer-subject: "[[2026111113190001]]"',
				'prayer-list: Familie',
				'prayer-cycle: mon, thu',
				'---',
				'',
			].join('\n'),
		);
	});

	it('leaves out subject and list for a topic without list', () => {
		const text = prayer_note_text({ title: 'Gemeinde', subject: null, list: '', cycle: '1w' });
		expect(text).toBe('---\ntitle: Gemeinde\naliases:\n  - Gemeinde\nprayer-schema: 1\nprayer-cycle: 1w\n---\n');
		const round = prayer_note_text({ title: 'Gemeinde', subject: null, list: '', cycle: '' });
		expect(round).toBe('---\ntitle: Gemeinde\naliases:\n  - Gemeinde\nprayer-schema: 1\n---\n');
	});
});
