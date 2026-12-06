import { type App, getLanguage, setIcon } from 'obsidian';
import { t } from '../i18n';
import { display_date } from '../shared/dates';
import { ask_icon, first_icon } from '../views/icons';
import { on_press, type PressPoint } from '../views/press';
import { type ListGroup, pick_random_next } from './overview';
import { first_line, type PrayerRequest } from './requests';
import { render_person, render_text_more, state_text } from './subject_parts';
import type { Subject } from './subjects';

/** What the due tab needs from the overview. */
export interface DueContext {
	app: App;
	/** Draw a list heading. */
	heading(el: HTMLElement, list: string): void;
	/** Show the detail of a subject, or the tiles again with null. */
	show(subject: Subject | null): void;
	/** Log a prayer or take it back. */
	toggle(subject: Subject): void;
	/** Card menu of a subject. */
	menu(subject: Subject, at: PressPoint): void;
	/** Menu of one request. */
	request_menu(subject: Subject, request: PrayerRequest, at: PressPoint): void;
	/** Unsaved impression text of a subject, kept across redraws. */
	draft(subject: Subject): string;
	set_draft(subject: Subject, text: string): void;
	/** Save an impression (prayer note and journal); true if written. */
	save_impression(subject: Subject, text: string): Promise<boolean>;
}

/** Impressions shown below the field, newest first. */
const RECENT_IMPRESSIONS = 3;

/** True if the subject is due and not yet prayed for today. */
export function is_open_today(subject: Subject): boolean {
	return subject.due && !subject.prayed_today;
}

/** Local-storage key of the tile layout; per device, not in the synced data.json. */
const LAYOUT_KEY = 'journal-prayer-due-layout';
const LAYOUT_SCHEMA_VERSION = 1;

/** True if the tiles are grouped under list headings on this device (default). */
export function load_grouped(app: App): boolean {
	const stored: unknown = app.loadLocalStorage(LAYOUT_KEY);
	if (typeof stored === 'object' && stored !== null && 'grouped' in stored && typeof stored.grouped === 'boolean')
		return stored.grouped;
	return true;
}

/** Remember the tile layout on this device. */
export function save_grouped(app: App, grouped: boolean): void {
	app.saveLocalStorage(LAYOUT_KEY, { schemaVersion: LAYOUT_SCHEMA_VERSION, grouped });
}

/**
 * Tiles with the names, under list headings or in one grid (same order); tap = detail,
 * hold = card menu. The button above switches the layout.
 */
export function render_tiles(
	el: HTMLElement,
	groups: readonly ListGroup<Subject>[],
	grouped: boolean,
	switch_layout: () => void,
	ctx: DueContext,
): void {
	const bar = el.createDiv({ cls: 'journal-prayer-due-bar' });
	const toggle = bar.createEl('button', { cls: 'journal-prayer-action' });
	setIcon(toggle.createSpan({ cls: 'journal-prayer-action-icon' }), grouped ? 'layout-grid' : 'list');
	toggle.createSpan({ text: t(grouped ? 'prayer.view.tiles_one_grid' : 'prayer.view.tiles_by_list') });
	toggle.addEventListener('click', switch_layout);
	const sections = grouped ? groups : [{ list: '', items: groups.flatMap((g) => g.items) }];
	for (const group of sections) {
		if (grouped) ctx.heading(el, group.list);
		const grid = el.createDiv({ cls: 'journal-prayer-tiles' });
		for (const subject of group.items) {
			const tile = grid.createDiv({ cls: 'journal-prayer-tile' });
			// Colored once prayed for today, like the detail.
			tile.toggleClass('is-prayed', subject.prayed_today);
			tile.createSpan({ cls: 'journal-prayer-tile-name', text: subject.title });
			on_press(
				tile,
				() => ctx.show(subject),
				(at) => ctx.menu(subject, at),
			);
		}
	}
}

/**
 * Detail of one subject: buttons (back, prayed, random next, menu), heading, person, one field per
 * open request and per request to ask about, impressions. Tap on a request = its menu; hold on the
 * card = card menu. Returns the impression field.
 */
export function render_detail(
	el: HTMLElement,
	subject: Subject,
	shown: readonly Subject[],
	ctx: DueContext,
): HTMLTextAreaElement {
	const bar = el.createDiv({ cls: 'journal-prayer-detail-bar' });
	const button = (icon: string, label: string, run: (evt: MouseEvent) => void): HTMLButtonElement => {
		const b = bar.createEl('button', { cls: 'journal-prayer-action' });
		setIcon(b.createSpan({ cls: 'journal-prayer-action-icon' }), icon);
		b.createSpan({ text: label });
		b.addEventListener('click', run);
		return b;
	};
	button('arrow-left', t('prayer.view.back'), () => ctx.show(null));
	const prayed = button(
		subject.prayed_today ? 'undo-2' : 'check-circle-2',
		t(subject.prayed_today ? 'prayer.view.take_back_prayer' : 'prayer.view.mark_prayed'),
		() => ctx.toggle(subject),
	);
	if (!subject.prayed_today) prayed.addClass('mod-cta');
	const next = pick_random_next(shown, is_open_today, (s) => s.file.path === subject.file.path);
	const random = button('shuffle', t('prayer.view.random_next'), () => next && ctx.show(next));
	random.disabled = next === null;
	button(first_icon('ellipsis', 'more-horizontal'), t('prayer.view.more'), (evt) => ctx.menu(subject, { x: evt.clientX, y: evt.clientY }));

	// Colored once prayed for today.
	const card = el.createDiv({ cls: 'journal-prayer-card journal-prayer-detail' });
	card.toggleClass('is-prayed', subject.prayed_today);
	card.toggleClass('is-paused', subject.paused);
	const head = card.createDiv({ cls: 'journal-prayer-detail-head' });
	head.createEl('h3', { cls: 'journal-prayer-detail-title', text: subject.title });
	head.createSpan({ cls: 'journal-prayer-card-state', text: state_text(subject) });
	const hold = (at: PressPoint): void => ctx.menu(subject, at);
	if (subject.person) render_person(ctx.app, card, subject.person, hold);
	for (const request of subject.open) render_request(card, request, (at) => ctx.request_menu(subject, request, at));
	if (subject.open.length === 0)
		card.createDiv({ cls: 'journal-prayer-empty journal-prayer-detail-none', text: t('prayer.view.no_requests') });
	for (const request of subject.asks) {
		const box = card.createDiv({ cls: 'journal-prayer-request is-ask' });
		setIcon(box.createSpan({ cls: 'journal-prayer-card-person-icon' }), ask_icon());
		box.createSpan({ text: t('prayer.view.ask_hint', { text: first_line(request.text) }) });
	}
	on_press(card, () => {}, hold);
	return render_impressions(el, subject, ctx);
}

/** Text field with "Save" for a new impression, then the last ones; returns the field. */
function render_impressions(el: HTMLElement, subject: Subject, ctx: DueContext): HTMLTextAreaElement {
	const box = el.createDiv({ cls: 'journal-prayer-impressions' });
	box.createEl('h4', { cls: 'journal-prayer-list-heading', text: t('prayer.view.impressions') });
	const input = box.createEl('textarea', {
		cls: 'journal-prayer-impression-input',
		attr: { rows: '3', placeholder: t('prayer.view.impression_placeholder') },
	});
	input.value = ctx.draft(subject);
	const row = box.createDiv({ cls: 'journal-prayer-due-bar' });
	const save = row.createEl('button', { cls: 'mod-cta', text: t('prayer.view.impression_save') });
	const update = (): void => {
		save.disabled = input.value.trim() === '';
	};
	update();
	input.addEventListener('input', () => {
		ctx.set_draft(subject, input.value);
		update();
	});
	const run = async (): Promise<void> => {
		save.disabled = true;
		if (await ctx.save_impression(subject, input.value)) {
			input.value = '';
			ctx.set_draft(subject, '');
		}
		update();
	};
	save.addEventListener('click', () => void run());
	input.addEventListener('keydown', (evt) => {
		if (evt.key === 'Enter' && (evt.ctrlKey || evt.metaKey) && !save.disabled) {
			evt.preventDefault();
			void run();
		}
	});
	for (const impression of subject.impressions.slice(-RECENT_IMPRESSIONS).reverse()) {
		const item = box.createDiv({ cls: 'journal-prayer-impression' });
		const date = impression.date ? display_date(impression.date, getLanguage(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
		if (date) item.createSpan({ cls: 'journal-prayer-impression-date', text: `${date} · ` });
		item.createSpan({ text: impression.text });
	}
	return input;
}

/** Field of one open request: text, deadline and notes; tap or hold = its menu. */
function render_request(el: HTMLElement, request: PrayerRequest, open_menu: (at: PressPoint) => void): void {
	const box = el.createDiv({ cls: 'journal-prayer-request' });
	const line = box.createDiv({ cls: 'journal-prayer-request-text', text: first_line(request.text) });
	if (request.deadline) {
		const date = display_date(request.deadline, getLanguage(), { day: 'numeric', month: 'short' });
		line.createSpan({ cls: 'journal-prayer-card-deadline', text: ` · ${t('prayer.view.until', { date })}` });
	}
	render_text_more(box, request.text);
	const notes = request.notes.filter((n) => n.trim() !== '');
	if (notes.length > 0) {
		const list = box.createDiv({ cls: 'journal-prayer-card-notes' });
		for (const note of notes) list.createDiv({ text: note.replace(/^[-*+][ \t]+/, '') });
	}
	// Keep presses on the request away from the card (hold there = card menu).
	for (const type of ['pointerdown', 'click', 'contextmenu'] as const)
		box.addEventListener(type, (evt) => evt.stopPropagation());
	on_press(
		box,
		() => {
			const rect = box.getBoundingClientRect();
			open_menu({ x: rect.left, y: rect.bottom });
		},
		open_menu,
	);
}
