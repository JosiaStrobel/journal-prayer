import { type App, normalizePath, type TFile } from 'obsidian';
import type { PluginSettings } from '../settings';
import { type Cycle, parse_cycle } from './cycle';
import { is_due, next_due } from './due';
import { note_title } from './note_suggest';
import { PRAYER_SCHEMA_VERSION } from './prayer_note';
import type { PrayerLogStore } from './prayer_log_store';
import { parse_requests, type PrayerRequest } from './requests';

/** A person or topic in the prayer overview. */
export interface Subject {
	file: TFile;
	title: string;
	/** Prayer list, empty if none. */
	list: string;
	cycle: Cycle;
	/** All requests of the note. */
	requests: PrayerRequest[];
	/** Open requests with text. */
	open: PrayerRequest[];
	/** Last prayer before today, or null. */
	last: string | null;
	prayed_today: boolean;
	/** Due today (before praying today). */
	due: boolean;
	/** Next due date after the last prayer (today counts if prayed today); null = due now. */
	next: string | null;
}

/** Prayer notes with their state for `today`, sorted by title. */
export async function load_subjects(
	app: App,
	settings: PluginSettings,
	log: PrayerLogStore,
	today: string,
): Promise<Subject[]> {
	const folder = `${normalizePath(settings.prayerFolder)}/`;
	const prayers = await log.prayers();
	const fallback = parse_cycle(settings.prayerCycle) ?? { kind: 'interval', count: 1, unit: 'w' };
	const result: Subject[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		if (!file.path.startsWith(folder)) continue;
		const front: Record<string, unknown> | undefined = app.metadataCache.getFileCache(file)?.frontmatter;
		const schema = front?.['prayer-schema'];
		if (typeof schema !== 'number' || schema > PRAYER_SCHEMA_VERSION) continue;
		const list = typeof front?.['prayer-list'] === 'string' ? front['prayer-list'].trim() : '';
		const cycle = parse_cycle(front?.['prayer-cycle']) ?? fallback;
		const dates = prayers.get(file.path) ?? [];
		const before = dates.filter((d) => d < today).sort();
		const last = before[before.length - 1] ?? null;
		const prayed_today = dates.includes(today);
		const requests = parse_requests((await app.vault.cachedRead(file)).split('\n'));
		result.push({
			file,
			title: note_title(app, file),
			list,
			cycle,
			requests,
			open: requests.filter((r) => !r.answered && r.text !== ''),
			last,
			prayed_today,
			due: is_due(cycle, last, today),
			next: next_due(cycle, prayed_today ? today : last),
		});
	}
	return result.sort((a, b) => a.title.localeCompare(b.title));
}
