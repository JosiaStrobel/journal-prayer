import { getLanguage, ItemView, Keymap, Platform, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { t } from '../i18n';
import { DAY_VIEW_TYPE, type Journal } from './journal';
import { display_date, format_date, is_date } from './journal_path';
import { LongPressLabels } from '../views/long_press_labels';
import { open_journal_view } from './journal_view';
import { BAR_LABEL_SELECTOR, BarFit, render_section_buttons } from './section_buttons';
import { bible_reading_icon } from '../views/icons';
import { open_today } from './new_entry';
import { render_log_line } from './log_line';
import type { EventIndex } from './event_index';
import { event_line_links } from './event_line';

/** Date `YYYY-MM-DD` as long local text in Obsidian's language, e.g. "Donnerstag, 3. Dezember 2026". */
function long_date(date: string): string {
	const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
	return display_date(date, getLanguage(), options);
}

/** Placeholder for a day without a note: shows the section buttons; the first one creates the note. */
export class DayView extends ItemView {
	private date = format_date(new Date());
	private readonly fit = new BarFit();

	constructor(
		leaf: WorkspaceLeaf,
		private readonly journal: Journal,
		private readonly events: EventIndex,
	) {
		super(leaf);
	}

	getViewType(): string {
		return DAY_VIEW_TYPE;
	}

	getDisplayText(): string {
		return this.date;
	}

	getIcon(): string {
		return 'book-open';
	}

	async onOpen(): Promise<void> {
		// Switch to the note when it appears, e.g. through sync.
		this.registerEvent(
			this.app.vault.on('create', (file) => {
				if (file.path === this.journal.path_of(this.date)) void this.journal.open_day(this.date, this.leaf);
				else if (this.journal.in_log_folder(file.path)) this.render();
			}),
		);
		// A log file of the day may vanish (sync, worklog script).
		this.registerEvent(
			this.app.vault.on('delete', (file) => {
				if (this.journal.in_log_folder(file.path)) this.render();
			}),
		);
		this.register(this.events.on_change(() => this.render()));
		this.render();
	}

	async onClose(): Promise<void> {
		this.fit.disconnect();
	}

	getState(): Record<string, unknown> {
		return { date: this.date };
	}

	async setState(state: unknown, result: ViewStateResult): Promise<void> {
		const date = (state as { date?: unknown } | null)?.date;
		if (typeof date === 'string' && is_date(date)) this.date = date;
		this.render();
		await super.setState(state, result);
	}

	/** Draw date, hint and section buttons. */
	private render(): void {
		const el = this.contentEl;
		el.empty();
		el.addClass('journal-prayer-day');
		el.createEl('h2', { text: long_date(this.date) });
		const links = [
			...event_line_links(this.events.on(this.date), this.date),
			...this.journal.day_logs(this.date).map((log) => ({ text: log.label, path: log.path })),
		];
		if (links.length > 0) {
			render_log_line(
				el,
				links,
				(path, event) => {
					// Like a link in a note: in place, with modifier in a new tab or split.
					const mod = Keymap.isModEvent(event);
					void this.journal.open_path(path, mod ? this.app.workspace.getLeaf(mod) : this.leaf);
				},
			);
		}
		el.createDiv({ cls: 'journal-prayer-day-empty', text: t('day.empty') });
		const bar = el.createDiv({ cls: 'journal-prayer-bar' });
		const actions = this.journal.bible_section
			? [{ label: t('bible.button'), icon: bible_reading_icon(), on_click: () => void this.journal.create_with_bible_reading(this.date, this.leaf) }]
			: [];
		render_section_buttons(
			bar,
			this.journal.sections,
			(id) => void this.journal.create_with_section(this.date, id, this.leaf),
			actions,
			{
				...this.journal.neighbours(this.date),
				go: (date) => void this.journal.open_day(date, this.leaf),
				create: this.date < format_date(new Date())
					? () => open_today(this.app, this.journal, () => this.leaf, { current: this.date, confirm: true })
					: undefined,
				overview: () => void open_journal_view(this.app),
				labels: Platform.isMobile ? new LongPressLabels(bar, BAR_LABEL_SELECTOR) : null,
			},
		);
		this.fit.watch(bar);
	}
}
