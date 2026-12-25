import { type App, type Menu, Notice, type TFile } from 'obsidian';
import { type MessageKey, t } from '../i18n';
import { type Journal, PRAYER_SECTION } from '../journal/journal';
import { format_date } from '../shared/dates';
import { ask_icon } from '../views/icons';
import { dom_menu, type IconColor, item_color, keep_menus_below } from '../views/menu_tooltips';
import { note_title, prayer_name } from './note_suggest';
import { EditRequestModal } from './edit_request_modal';
import {
	add_request,
	answered_journal_lines,
	type ClosedState,
	close_request,
	add_closing_note,
	edit_request,
	mark_ask,
	type RequestChanges,
	reopen_request,
	switch_closed,
	update_journal_lines,
} from './request_edit';
import { add_impression, type Impression, impression_journal_line, mark_shared, unmark_share } from './impressions';
import { first_line, type PrayerRequest } from './requests';
import { TextModal } from './text_modal';

/** Longest request text shown in menus and titles. */
const SHORT_TEXT_CHARS = 40;

/** First line of a request text, shortened for menus and dialog titles. */
export function short_text(text: string): string {
	const line = first_line(text);
	if (line.length > SHORT_TEXT_CHARS) return `${line.slice(0, SHORT_TEXT_CHARS - 1)}…`;
	return line.length < text.length ? `${line} …` : line;
}

/** Adding, closing, moving to "ask", deadlines and reopening of prayer requests in prayer notes. */
export class RequestActions {
	constructor(
		private readonly app: App,
		private readonly journal: Journal,
	) {}

	/** Ask for a new request and add it to the prayer note. */
	ask_add(file: TFile): void {
		new TextModal(
			this.app,
			{
				title: t('prayer.request.add_title', { name: prayer_name(this.app, file) }),
				label: '',
				placeholder: t('prayer.request.add_placeholder'),
				button: t('prayer.request.add_button'),
				date_label: t('prayer.request.deadline_label'),
				optional: false,
				multiline: true,
				lists: true,
			},
			(text, deadline) => void this.write(file, (current) => add_request(current, text, format_date(new Date()), deadline)),
		).open();
	}

	/**
	 * Menu of one request at `at`, above the card menu: answered, archive, ask later and deadline
	 * (open only). `after` runs when it closes, with false if an item was chosen.
	 */
	show_request_menu(file: TFile, request: PrayerRequest, at: { x: number; y: number }, after: (keep: boolean) => void): Menu {
		const menu = dom_menu();
		let keep = true;
		menu.onHide(() => after(keep));
		const add = (title: string, icon: string, color: IconColor, run: () => void): void => {
			menu.addItem((item) => {
				item.setTitle(title)
					.setIcon(icon)
					.onClick(() => {
						keep = false;
						run();
					});
				item_color(item, color);
			});
		};
		add(t('prayer.view.edit_request'), 'pencil', 'blue', () => this.ask_edit(file, request));
		add(t('prayer.view.add_update'), 'message-square-plus', 'purple', () => this.ask_update(file, request));
		if (request.state === 'open')
			add(t('prayer.view.ask_later'), ask_icon(), 'orange', () => void this.ask_later(file, request));
		add(t('prayer.view.answer_item'), 'check-circle-2', 'green', () => this.ask_close(file, request, 'answered'));
		add(t('prayer.view.archive_item'), 'archive', 'yellow', () => this.ask_close(file, request, 'archived'));
		menu.showAtPosition(at);
		keep_menus_below(menu);
		return menu;
	}

	/** Edit text and deadline. */
	ask_edit(file: TFile, request: PrayerRequest): void {
		new EditRequestModal(this.app, t('prayer.request.edit_title', { text: short_text(request.text) }), request, (changes) => {
			void this.edit(file, request, changes);
		}).open();
	}

	/** Ask for an update; it goes below the request and into today's journal. */
	ask_update(file: TFile, request: PrayerRequest): void {
		new TextModal(
			this.app,
			{
				title: t('prayer.request.update_title', { text: short_text(request.text) }),
				label: '',
				placeholder: t('prayer.request.update_placeholder'),
				button: t('prayer.request.update_button'),
				optional: false,
				multiline: true,
			},
			(update) => void this.edit(file, request, { update }),
		).open();
	}

	/** Ask for an optional note, then close the request as answered or archived. */
	ask_close(file: TFile, request: PrayerRequest, state: ClosedState): void {
		const answered = state === 'answered';
		new TextModal(
			this.app,
			{
				title: t(answered ? 'prayer.request.answer_title' : 'prayer.request.archive_title', { text: short_text(request.text) }),
				label: '',
				placeholder: t(answered ? 'prayer.request.answer_placeholder' : 'prayer.request.archive_placeholder'),
				button: t(answered ? 'prayer.request.answer_button' : 'prayer.request.archive_button'),
				optional: true,
			},
			(note) => void this.close(file, request, state, note),
		).open();
	}

	/** Ask for a closing note and add it below a closed request (no journal line). */
	ask_closing_note(file: TFile, request: PrayerRequest): void {
		new TextModal(
			this.app,
			{
				title: t('prayer.request.closing_note_title', { text: short_text(request.text) }),
				label: '',
				placeholder: t('prayer.request.closing_note_placeholder'),
				button: t('prayer.request.closing_note_button'),
				optional: false,
			},
			(note) => {
				const today = format_date(new Date());
				void this.write(file, (current) => add_closing_note(current, request.line, request.raw, today, note));
			},
		).open();
	}

	/** Move a request to "ask". */
	async ask_later(file: TFile, request: PrayerRequest): Promise<void> {
		const today = format_date(new Date());
		if (await this.write(file, (current) => mark_ask(current, request.line, request.raw, today))) {
			new Notice(t('notice.request_asked'));
		}
	}

	/** Back from "ask" into prayer: `[ ]`, a passed deadline is removed. */
	async back_to_active(file: TFile, request: PrayerRequest): Promise<void> {
		const today = format_date(new Date());
		if (await this.write(file, (current) => reopen_request(current, request.line, request.raw, today))) {
			new Notice(t('notice.request_active'));
		}
	}

	/** Switch a closed request between answered and archived; notes and the journal line stay. */
	async switch(file: TFile, request: PrayerRequest): Promise<void> {
		const today = format_date(new Date());
		if (await this.write(file, (current) => switch_closed(current, request.line, request.raw, today))) {
			new Notice(t('notice.request_switched'));
		}
	}

	/** Reopen a closed request; notes and the journal line stay. */
	async reopen(file: TFile, request: PrayerRequest): Promise<void> {
		if (await this.write(file, (current) => reopen_request(current, request.line, request.raw))) {
			new Notice(t('notice.answer_taken_back'));
		}
	}

	/** Add an impression (marked to pass on if `share`) to the prayer note and a line to today's journal. True if written. */
	async add_impression(file: TFile, text: string, share = false): Promise<boolean> {
		if (text.trim() === '') return false;
		const today = format_date(new Date());
		if (!(await this.write(file, (current) => add_impression(current, text, today, share)))) return false;
		const link = this.app.fileManager.generateMarkdownLink(file, this.journal.path_of(today), undefined, note_title(this.app, file));
		await this.journal.append_to_day(today, PRAYER_SECTION, [impression_journal_line(link, text)]);
		return true;
	}

	/** Mark an impression as passed on (`[shared:: today]`). */
	async impression_passed_on(file: TFile, impression: Impression): Promise<void> {
		const today = format_date(new Date());
		const done = await this.write(file, (current) => mark_shared(current, impression.line, impression.raw, today), 'notice.impression_changed');
		if (done) new Notice(t('notice.impression_shared'));
	}

	/** Remove the mark to pass an impression on. */
	async impression_unmark(file: TFile, impression: Impression): Promise<void> {
		const done = await this.write(file, (current) => unmark_share(current, impression.line, impression.raw), 'notice.impression_changed');
		if (done) new Notice(t('notice.impression_unmarked'));
	}

	/** Write the edit; an update gets a journal line. */
	private async edit(file: TFile, request: PrayerRequest, changes: RequestChanges): Promise<void> {
		const today = format_date(new Date());
		const edited = await this.write(file, (current) => edit_request(current, request.line, request.raw, request.text, changes, today));
		if (!edited || (changes.update ?? '').trim() === '') return;
		const text = changes.text ?? request.text;
		const link = this.app.fileManager.generateMarkdownLink(file, this.journal.path_of(today), undefined, note_title(this.app, file));
		await this.journal.append_to_day(today, PRAYER_SECTION, update_journal_lines(link, text, changes.update ?? ''));
	}

	/** Close the request; if answered, append a line to today's journal. */
	private async close(file: TFile, request: PrayerRequest, state: ClosedState, note: string): Promise<void> {
		const today = format_date(new Date());
		const closed = await this.write(file, (current) => close_request(current, request.line, request.raw, state, today, note));
		if (!closed || state !== 'answered') return;
		const day_path = this.journal.path_of(today);
		const link = this.app.fileManager.generateMarkdownLink(file, day_path, undefined, note_title(this.app, file));
		await this.journal.append_to_day(today, PRAYER_SECTION, answered_journal_lines(t('prayer.request.answered_label'), link, request.text, note));
	}

	/**
	 * Change a prayer note line-wise; `edit` returns null if the request is gone or changed,
	 * then nothing is written and a notice shown. True if the edit applied.
	 */
	async write(
		file: TFile,
		edit: (text: string) => string | null,
		changed_key: MessageKey = 'notice.request_changed',
	): Promise<boolean> {
		let applied = false;
		try {
			// Check before writing, so an unchanged note is not written at all.
			const before = await this.app.vault.read(file);
			const preview = edit(before);
			if (preview === before) return true;
			if (preview !== null) {
				await this.app.vault.process(file, (current) => {
					const next = edit(current);
					applied = next !== null;
					return next ?? current;
				});
			}
		} catch (error) {
			new Notice(t('notice.request_write_failed'));
			console.error('journal-prayer: changing prayer request failed', error);
			return false;
		}
		if (!applied) new Notice(t(changed_key));
		return applied;
	}
}
