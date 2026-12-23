import { type App, Keymap, Platform, setIcon, setTooltip, ToggleComponent } from 'obsidian';
import { t } from '../i18n';
import { ask_icon, first_icon } from '../views/icons';
import { on_press, type PressPoint } from '../views/press';
import type { AudioPlayer } from '../views/audio_button';
import type { Impression } from './impressions';
import { text_parts } from './impression_text';
import { pick_random_next } from './overview';
import { first_line, type PrayerRequest } from './requests';
import { press_request, render_fire, render_person, render_text_more, state_text } from './subject_parts';
import type { Subject } from './subjects';
import { short_date } from '../views/date_text';
import { create_record_parts, show_recording as show_record_state } from '../views/record_button';

/** What the due tab needs from the overview. */
export interface DueContext {
	app: App;
	/** Draw a list heading. */
	heading(el: HTMLElement, list: string): void;
	/** Show the detail of a subject, or the tiles again with null. */
	show(subject: Subject | null): void;
	/** Log a prayer or take it back. */
	toggle(subject: Subject): void;
	/** Card menu of a subject; `requests` false leaves out the request items. */
	menu(subject: Subject, at: PressPoint, requests: boolean): void;
	/** Menu of one request. */
	request_menu(subject: Subject, request: PrayerRequest, at: PressPoint): void;
	/** Menu of one impression. */
	impression_menu(subject: Subject, impression: Impression, at: PressPoint): void;
	/** Plays voice notes linked in impressions. */
	player: AudioPlayer;
	/** Unsaved impression text of a subject, kept across redraws. */
	draft(subject: Subject): string;
	set_draft(subject: Subject, text: string): void;
	/** Unsaved state of the switch "To pass on", kept across redraws. */
	share_draft(subject: Subject): boolean;
	set_share_draft(subject: Subject, on: boolean): void;
	/** Record a voice note (Marked Transcript) whose text goes into the impression field; null if not available. */
	record: ((subject: Subject) => void) | null;
	/** True while marked-transcript records. */
	recording(): boolean;
	/** Save an impression (prayer note and journal), marked to pass on if `share`; true if written. */
	save_impression(subject: Subject, text: string, share: boolean): Promise<boolean>;
	/** Time in ms since "Prayed" for the subject while its fire bursts, else null. */
	fire_burst(subject: Subject): number | null;
}

/** Impressions shown below the field, newest first. */
const RECENT_IMPRESSIONS = 3;

/** True if the subject is shown in "Open": open in its round, or due by its own cycle. */
export function is_open_today(subject: Subject): boolean {
	return subject.due;
}

/** Local-storage key of the tile layout; per device, not in the synced data.json. */
const LAYOUT_KEY = 'journal-prayer-due-layout';
const LAYOUT_SCHEMA_VERSION = 3;

/**
 * True if the tiles are grouped under list headings on this device (default). Version 2 stored
 * one value per area: its value for "Open" is taken.
 */
export function load_grouped(app: App): boolean {
	const stored: unknown = app.loadLocalStorage(LAYOUT_KEY);
	if (typeof stored !== 'object' || stored === null) return true;
	const s = stored as Record<string, unknown>;
	if (typeof s.grouped === 'boolean') return s.grouped;
	if (typeof s.open === 'boolean') return s.open;
	return true;
}

/** Remember the tile layout on this device. */
export function save_grouped(app: App, grouped: boolean): void {
	app.saveLocalStorage(LAYOUT_KEY, { schemaVersion: LAYOUT_SCHEMA_VERSION, grouped });
}

/** Grid of tiles with the names (see `add_tiles`); returns the grid. */
export function render_tiles(el: HTMLElement, subjects: readonly Subject[], fade: boolean, ctx: DueContext): HTMLElement {
	const grid = el.createDiv({ cls: 'journal-prayer-tiles' });
	add_tiles(grid, subjects, fade, ctx);
	return grid;
}

/**
 * Tiles with the names into a grid; tap = detail, hold = card menu. With `fade`, tiles fade from
 * yellow to neutral by the time since the last prayer ("Prayed").
 */
export function add_tiles(grid: HTMLElement, subjects: readonly Subject[], fade: boolean, ctx: DueContext): void {
	for (const subject of subjects) {
		const tile = grid.createDiv({ cls: 'journal-prayer-tile' });
		if (fade) tile.addClass(`is-fade-${subject.fade}`);
		tile.createSpan({ cls: 'journal-prayer-tile-name', text: subject.title });
		on_press(
			tile,
			() => ctx.show(subject),
			(at) => ctx.menu(subject, at, true),
		);
	}
}

/**
 * Detail of one subject: heading, person, one field per open request and per request to ask
 * about, impressions, then the button bar at the bottom of the view. Tap on a request = its menu;
 * hold on the card or the "more" button next to the name = card menu. Returns the impression field.
 */
export function render_detail(
	el: HTMLElement,
	subject: Subject,
	shown: readonly Subject[],
	ctx: DueContext,
): HTMLTextAreaElement {
	// Colored once prayed for today.
	const card = el.createDiv({ cls: 'journal-prayer-card journal-prayer-detail' });
	card.toggleClass('is-prayed', subject.prayed_today);
	card.toggleClass('is-paused', subject.paused);
	const head = card.createDiv({ cls: 'journal-prayer-detail-head' });
	head.createEl('h3', { cls: 'journal-prayer-detail-title', text: subject.title });
	// The requests are visible here, so the menu leaves them out.
	const hold = (at: PressPoint): void => ctx.menu(subject, at, false);
	const more = head.createEl('button', { cls: 'clickable-icon journal-prayer-detail-more' });
	setIcon(more, first_icon('ellipsis', 'more-horizontal'));
	setTooltip(more, t('prayer.view.more'));
	more.addEventListener('click', (evt) => {
		const rect = more.getBoundingClientRect();
		hold({ x: rect.left, y: rect.bottom });
		evt.stopPropagation();
	});
	head.createSpan({ cls: 'journal-prayer-card-state', text: state_text(subject) });
	if (subject.person) render_person(ctx.app, card, subject.person, hold);
	const burst = ctx.fire_burst(subject);
	for (const request of subject.open) {
		const box = render_request(card, request, (at) => ctx.request_menu(subject, request, at));
		render_fire(box, subject.fire.get(request) ?? 0, burst);
	}
	if (subject.open.length === 0)
		card.createDiv({ cls: 'journal-prayer-empty journal-prayer-detail-none', text: t('prayer.view.no_requests') });
	for (const request of subject.asks) {
		const box = card.createDiv({ cls: 'journal-prayer-request is-ask' });
		setIcon(box.createSpan({ cls: 'journal-prayer-card-person-icon' }), ask_icon());
		box.createSpan({ text: t('prayer.view.ask_hint', { text: first_line(request.text) }) });
	}
	on_press(card, () => {}, hold);
	render_prayed(el.createDiv({ cls: 'journal-prayer-prayed-row' }), subject, ctx);
	const input = render_impressions(el, subject, ctx);
	render_detail_bar(el, subject, shown, ctx);
	return input;
}

/** Button with icon and label (icon only with tooltip if `round`). */
function action_button(
	el: HTMLElement,
	icon: string,
	label: string,
	run: () => void,
	round = false,
): HTMLButtonElement {
	const b = el.createEl('button', { cls: round ? 'journal-prayer-action is-round' : 'journal-prayer-action' });
	setIcon(b.createSpan({ cls: 'journal-prayer-action-icon' }), icon);
	if (round) setTooltip(b, label);
	else b.createSpan({ text: label });
	b.addEventListener('click', run);
	return b;
}

/** Button "Prayed", or "Take back" once prayed for today. */
function render_prayed(el: HTMLElement, subject: Subject, ctx: DueContext): void {
	const prayed = action_button(
		el,
		subject.prayed_today ? 'undo-2' : 'check-circle-2',
		t(subject.prayed_today ? 'prayer.view.take_back_prayer' : 'prayer.view.mark_prayed'),
		() => ctx.toggle(subject),
	);
	if (!subject.prayed_today) prayed.addClass('mod-cta');
}

/**
 * Bar at the bottom of the view: back and random next. Mobile: random next at the right;
 * phone: both as round buttons floating above Obsidian's navbar, which covers the bottom.
 */
function render_detail_bar(el: HTMLElement, subject: Subject, shown: readonly Subject[], ctx: DueContext): void {
	const floating = Platform.isPhone;
	const bar = el.createDiv({ cls: 'journal-prayer-detail-bar' });
	bar.toggleClass('is-spread', Platform.isMobile);
	bar.toggleClass('is-floating', floating);
	action_button(bar, 'arrow-left', t('prayer.view.back'), () => ctx.show(null), floating);
	const next = pick_random_next(shown, is_open_today, (s) => s.file.path === subject.file.path);
	const random = action_button(bar, 'shuffle', t('prayer.view.random_next'), () => next && ctx.show(next), floating);
	random.disabled = next === null;
}

/** Class of the record buttons next to "Save", to update them when a recording starts or ends. */
export const RECORD_BUTTON_CLASS = 'journal-prayer-impression-record';

/** Show on a record button of the impressions whether a recording runs. */
export function show_recording(button: HTMLElement, recording: boolean): void {
	show_record_state(button, recording, t('prayer.view.impression_record_tooltip'));
}

/** Text field with switch "To pass on" and "Save" for a new impression, then the last ones; returns the field. */
function render_impressions(el: HTMLElement, subject: Subject, ctx: DueContext): HTMLTextAreaElement {
	const box = el.createDiv({ cls: 'journal-prayer-impressions' });
	box.createEl('h4', { cls: 'journal-prayer-list-heading', text: t('prayer.view.impressions') });
	const input = box.createEl('textarea', {
		cls: 'journal-prayer-impression-input',
		attr: { rows: '3', placeholder: t('prayer.view.impression_placeholder') },
	});
	input.value = ctx.draft(subject);
	// Lets a voice note that finishes after a redraw find the current field.
	input.dataset.subject = subject.file.path;
	const row = box.createDiv({ cls: 'journal-prayer-due-bar' });
	const share_box = row.createDiv({ cls: 'journal-prayer-share-switch' });
	const share_label = share_box.createSpan({ text: t('prayer.view.to_pass_on') });
	setTooltip(share_box, t('prayer.view.to_pass_on_hint'));
	const share = new ToggleComponent(share_box)
		.setValue(ctx.share_draft(subject))
		.onChange((on) => ctx.set_share_draft(subject, on));
	share_label.addEventListener('click', () => {
		share.setValue(!share.getValue());
	});
	const record = ctx.record;
	if (record) {
		const button = row.createEl('button', { cls: RECORD_BUTTON_CLASS });
		create_record_parts(button);
		show_recording(button, ctx.recording());
		button.addEventListener('click', () => record(subject));
	}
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
		if (await ctx.save_impression(subject, input.value, share.getValue())) {
			input.value = '';
			ctx.set_draft(subject, '');
			share.setValue(false);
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
		const date = impression.date ? short_date(impression.date) : '';
		if (date) item.createSpan({ cls: 'journal-prayer-impression-date', text: `${date} · ` });
		render_impression_text(item.createSpan(), impression.text, subject, ctx);
		const mark = share_mark(impression);
		if (mark) item.createSpan({ cls: 'journal-prayer-impression-date', text: ` · ${mark}` });
		const menu = (at: PressPoint): void => ctx.impression_menu(subject, impression, at);
		on_press(item, menu, menu);
	}
	return input;
}

/** Impression text with clickable links; linked audio files as play buttons. */
function render_impression_text(el: HTMLElement, text: string, subject: Subject, ctx: DueContext): void {
	const source = subject.file.path;
	for (const part of text_parts(text)) {
		if (part.kind === 'text') {
			el.appendText(part.text);
			continue;
		}
		const file = ctx.app.metadataCache.getFirstLinkpathDest(part.target, source);
		if (part.audio && file) {
			ctx.player.button(el, ctx.app.vault.getResourcePath(file), file.basename);
			continue;
		}
		const link = el.createEl('a', { cls: 'internal-link', text: part.label, href: '#' });
		link.toggleClass('is-unresolved', file === null);
		// Keep the press of the entry (menu) from starting.
		link.addEventListener('pointerdown', (evt) => evt.stopPropagation());
		link.addEventListener('click', (evt) => {
			evt.preventDefault();
			evt.stopPropagation();
			void ctx.app.workspace.openLinkText(part.target, source, Keymap.isModEvent(evt) || 'tab');
		});
	}
}

/** "to pass on" or "passed on <date>"; empty if not marked. */
function share_mark(impression: Impression): string {
	if (impression.share === 'open') return t('prayer.view.impression_open');
	if (impression.share !== 'shared') return '';
	const date = impression.shared_on ? short_date(impression.shared_on) : '';
	return t('prayer.view.impression_shared_on', { date }).trim();
}

/** Field of one open request: text, deadline and notes; tap or hold = its menu. Returns the field. */
function render_request(el: HTMLElement, request: PrayerRequest, open_menu: (at: PressPoint) => void): HTMLElement {
	const box = el.createDiv({ cls: 'journal-prayer-request' });
	// Fire at the top right, the text flows around it.
	const fire_slot = box.createDiv({ cls: 'journal-prayer-request-fire' });
	const line = box.createDiv({ cls: 'journal-prayer-request-text', text: first_line(request.text) });
	if (request.deadline) {
		const date = short_date(request.deadline);
		line.createSpan({ cls: 'journal-prayer-card-deadline', text: ` · ${t('prayer.view.until', { date })}` });
	}
	render_text_more(box, request.text);
	const notes = request.notes.filter((n) => n.trim() !== '');
	if (notes.length > 0) {
		const list = box.createDiv({ cls: 'journal-prayer-card-notes' });
		for (const note of notes) list.createDiv({ text: note.replace(/^[-*+][ \t]+/, '') });
	}
	press_request(box, open_menu);
	return fire_slot;
}
