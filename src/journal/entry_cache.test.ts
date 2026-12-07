import { describe, expect, it } from 'vitest';
import type { SectionDef } from '../settings';
import { EntryCache, type EntryFile } from './entry_cache';

const DEFS: SectionDef[] = [{ id: 'dream', heading: 'Traum', hint: '' }];

/** In-memory files with a read counter. */
function store(texts: Record<string, string>) {
	const reads: string[] = [];
	const read = async (path: string): Promise<string> => {
		reads.push(path);
		const text = texts[path];
		if (text === undefined) throw new Error(`missing ${path}`);
		return text;
	};
	return { reads, read };
}

const file = (date: string, mtime: number): EntryFile => ({ path: `J/${date.slice(0, 4)}/${date}.md`, date, mtime });

describe('EntryCache', () => {
	it('reads new files once and returns entries newest first', async () => {
		const s = store({ 'J/2026/2026-01-01.md': '## Traum\nA', 'J/2026/2026-02-01.md': '## Traum\nB' });
		const cache = new EntryCache();
		const files = [file('2026-01-01', 1), file('2026-02-01', 1)];
		const entries = await cache.refresh(files, DEFS, { read: s.read });
		expect(entries.map((e) => e.date)).toEqual(['2026-02-01', '2026-01-01']);
		await cache.refresh(files, DEFS, { read: s.read });
		expect(s.reads).toHaveLength(2);
	});

	it('re-reads changed and forgotten files, drops deleted ones', async () => {
		const texts = { 'J/2026/2026-01-01.md': '## Traum\nA', 'J/2026/2026-02-01.md': '## Traum\nB' };
		const s = store(texts);
		const cache = new EntryCache();
		await cache.refresh([file('2026-01-01', 1), file('2026-02-01', 1)], DEFS, { read: s.read });
		texts['J/2026/2026-01-01.md'] = '## Traum\nNeu';
		const entries = await cache.refresh([file('2026-01-01', 2)], DEFS, { read: s.read });
		expect(entries).toEqual([{ date: '2026-01-01', sections: [{ id: 'dream', text: 'Neu' }], attachments: [] }]);
		cache.forget('J/2026/2026-01-01.md');
		await cache.refresh([file('2026-01-01', 2)], DEFS, { read: s.read });
		expect(s.reads).toEqual(['J/2026/2026-01-01.md', 'J/2026/2026-02-01.md', 'J/2026/2026-01-01.md', 'J/2026/2026-01-01.md']);
	});

	it('reads everything again when the sections change', async () => {
		const s = store({ 'J/2026/2026-01-01.md': '## Traum\nA' });
		const cache = new EntryCache();
		await cache.refresh([file('2026-01-01', 1)], DEFS, { read: s.read });
		const entries = await cache.refresh([file('2026-01-01', 1)], [{ id: 'dream', heading: 'Dream', hint: '' }], { read: s.read });
		expect(s.reads).toHaveLength(2);
		expect(entries[0]!.sections).toEqual([{ id: '', text: 'Traum\nA' }]);
	});

	it('skips unreadable files and pauses between batches', async () => {
		const texts: Record<string, string> = {};
		const files: EntryFile[] = [];
		for (let d = 1; d <= 28; d++) {
			for (const m of ['01', '02', '03', '04']) {
				const f = file(`2026-${m}-${String(d).padStart(2, '0')}`, 1);
				files.push(f);
				texts[f.path] = 'x';
			}
		}
		delete texts[files[0]!.path];
		const s = store(texts);
		let pauses = 0;
		const errors: string[] = [];
		const entries = await new EntryCache().refresh(files, DEFS, {
			read: s.read,
			pause: async () => void pauses++,
			on_error: (path) => errors.push(path),
		});
		expect(entries).toHaveLength(111);
		expect(errors).toEqual([files[0]!.path]);
		expect(pauses).toBe(2);
	});
});
