import { type App, normalizePath, type TFile } from 'obsidian';
import type { PluginSettings } from '../settings';
import { type Cycle, parse_cycle } from './cycle';
import { is_due, next_due } from './due';
import { type Impression, parse_impressions } from './impressions';
import { note_title, prayer_name } from './note_suggest';
import { PRAYER_SCHEMA_VERSION } from './prayer_note';
import type { PrayerLogStore } from './prayer_log_store';
import { is_active, needs_ask, parse_requests, type PrayerRequest } from './requests';

/** A person or topic in the prayer overview. */
export interface Subject {
	file: TFile;
	title: string;
	/** Prayer list, empty if none. */
	list: string;
	cycle: Cycle;
	/** All requests of the note. */
	requests: PrayerRequest[];
	/** Requests prayed for: open, with text, deadline not passed. */
	open: PrayerRequest[];
	/** Requests to ask about: `[?]` or deadline passed. */
	asks: PrayerRequest[];
	/** Last prayer before today, or null. */
	last: string | null;
	prayed_today: boolean;
	/** Paused by `prayer-paused: true` in the note. */
	note_paused: boolean;
	/** Paused by the note itself or its list; never due. */
	paused: boolean;
	/** Due today (before praying today); false while paused. */
	due: boolean;
	/** Next due date after the last prayer (today counts if prayed today); null = due now. */
	next: string | null;
	/** Linked person (`prayer-subject`), or null for topics. */
	person: LinkedPerson | null;
	/** Entries of the impressions section, in note order. */
	impressions: Impression[];
}

/** The person a prayer note links to. */
export interface LinkedPerson {
	name: string;
	/** Linked note, or null if the link points to no existing note. */
	target: TFile | null;
}

/** Person from `prayer-subject`: title of the linked note, else the link or plain text. */
function linked_person(app: App, file: TFile, front: Record<string, unknown> | undefined): LinkedPerson | null {
	const link = app.metadataCache.getFileCache(file)?.frontmatterLinks?.find((l) => l.key === 'prayer-subject');
	if (link) {
		const target = app.metadataCache.getFirstLinkpathDest(link.link, file.path);
		if (target) return { name: note_title(app, target), target };
		return { name: link.displayText ?? link.link, target: null };
	}
	const raw = front?.['prayer-subject'];
	return typeof raw === 'string' && raw.trim() !== '' ? { name: raw.trim(), target: null } : null;
}

/** Texts a request search looks at: request text, its notes, title and person of the subject. */
export function request_search_texts(subject: Subject, request: PrayerRequest): string[] {
	return [request.text, ...request.notes, subject.title, subject.person?.name ?? ''];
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
		const note_paused = front?.['prayer-paused'] === true;
		const paused = note_paused || (list !== '' && settings.pausedLists.includes(list));
		const lines = (await app.vault.cachedRead(file)).split('\n');
		const requests = parse_requests(lines);
		result.push({
			file,
			title: prayer_name(app, file),
			list,
			cycle,
			requests,
			open: requests.filter((r) => is_active(r, today)),
			asks: requests.filter((r) => needs_ask(r, today)),
			last,
			prayed_today,
			note_paused,
			paused,
			due: !paused && is_due(cycle, last, today),
			next: next_due(cycle, prayed_today ? today : last),
			person: linked_person(app, file, front),
			impressions: parse_impressions(lines),
		});
	}
	return result.sort((a, b) => a.title.localeCompare(b.title));
}
