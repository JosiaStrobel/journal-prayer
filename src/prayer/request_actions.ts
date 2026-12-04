import { type App, Notice, type TFile } from 'obsidian';
import { t } from '../i18n';
import { type Journal, PRAYER_SECTION } from '../journal/journal';
import { format_date } from '../shared/dates';
import { note_title } from './note_suggest';
import { add_request, answered_journal_lines, mark_answered, unmark_answered } from './request_edit';
import type { PrayerRequest } from './requests';
import { TextModal } from './text_modal';

/** Longest request text shown in menus and titles. */
const SHORT_TEXT_CHARS = 40;

/** Request text shortened for menus and dialog titles. */
export function short_text(text: string): string {
	return text.length > SHORT_TEXT_CHARS ? `${text.slice(0, SHORT_TEXT_CHARS - 1)}…` : text;
}

/** Adding, answering and taking back prayer requests in prayer notes. */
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
				title: t('prayer.request.add_title', { name: note_title(this.app, file) }),
				label: '',
				placeholder: t('prayer.request.add_placeholder'),
				button: t('prayer.request.add_button'),
				optional: false,
			},
			(text) => void this.write(file, (current) => add_request(current, text, format_date(new Date()))),
		).open();
	}

	/** Ask for an optional note, mark the request answered and add a line to today's journal. */
	ask_answer(file: TFile, request: PrayerRequest): void {
		new TextModal(
			this.app,
			{
				title: t('prayer.request.answer_title', { text: short_text(request.text) }),
				label: '',
				placeholder: t('prayer.request.answer_placeholder'),
				button: t('prayer.request.answer_button'),
				optional: true,
			},
			(note) => void this.answer(file, request, note),
		).open();
	}

	/** Take back an answer; notes and the journal line stay. */
	async unanswer(file: TFile, request: PrayerRequest): Promise<void> {
		if (await this.write(file, (current) => unmark_answered(current, request.line, request.raw))) {
			new Notice(t('notice.answer_taken_back'));
		}
	}

	/** Mark answered, then append to the journal. */
	private async answer(file: TFile, request: PrayerRequest, note: string): Promise<void> {
		const today = format_date(new Date());
		if (!(await this.write(file, (current) => mark_answered(current, request.line, request.raw, today, note)))) return;
		const day_path = this.journal.path_of(today);
		const link = this.app.fileManager.generateMarkdownLink(file, day_path, undefined, note_title(this.app, file));
		await this.journal.append_to_day(today, PRAYER_SECTION, answered_journal_lines(t('prayer.request.answered_label'), link, request.text, note));
	}

	/**
	 * Change a prayer note line-wise; `edit` returns null if the request is gone or changed,
	 * then nothing is written and a notice shown. True if the edit applied.
	 */
	private async write(file: TFile, edit: (text: string) => string | null): Promise<boolean> {
		let applied = false;
		try {
			// Check before writing, so an unchanged note is not written at all.
			if (edit(await this.app.vault.read(file)) !== null) {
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
		if (!applied) new Notice(t('notice.request_changed'));
		return applied;
	}
}
