import type { EditorState, Extension, Range } from '@codemirror/state';
import {
	Decoration,
	type DecorationSet,
	EditorView,
	type Panel,
	type PanelConstructor,
	showPanel,
	ViewPlugin,
	type ViewUpdate,
	WidgetType,
} from '@codemirror/view';
import { type App, editorInfoField, Platform } from 'obsidian';
import { t } from '../i18n';
import { LongPressLabels } from '../views/long_press_labels';
import { BIBLE_SECTION, type Journal } from './journal';
import { can_record, is_recording, record_at, VOICE_NOTE_SECTION, watch_recording } from './voice_note';
import { create_record_parts, show_recording } from '../views/record_button';
import { find_sections, plan_append, plan_insert, type TextPos } from './sections';
import { open_journal_view } from './journal_view';
import { bible_reading_icon } from '../views/icons';
import { BAR_LABEL_SELECTOR, type BarNav, BarFit, render_section_buttons } from './section_buttons';
import { format_date } from '../shared/dates';
import { open_today } from './new_entry';

/** Path of the journal note shown in an editor, or null for other files. */
function journal_file(state: EditorState, journal: Journal): string | null {
	const path = state.field(editorInfoField, false)?.file?.path;
	return path && journal.is_journal(path) ? path : null;
}

/** Editor extensions of the journal: section bar and hints under empty headings. */
export function journal_editor_extensions(journal: Journal): Extension[] {
	return [section_bar(journal), section_hints(journal)];
}

// ---------------------------------------------------------------- section bar

/** Offset of a line/column position in a document. */
function offset(doc: EditorState['doc'], pos: TextPos): number {
	return doc.line(pos.line + 1).from + pos.ch;
}

/**
 * Bar above journal notes (below on phones): previous/next entry, a button per missing section
 * and the bible reading button.
 */
function section_bar(journal: Journal): Extension {
	// Stable constructor, so the panel is kept (not rebuilt) while it stays visible.
	const create: PanelConstructor = (view) => new SectionBar(view, journal);
	const shown = (state: EditorState): boolean => {
		const path = journal_file(state, journal);
		// Always shown in journal notes: it has the button to the journal overview.
		return path !== null;
	};
	return showPanel.compute(['doc', editorInfoField], (state) => (shown(state) ? create : null));
}

/** Time after an insert in which an opening keyboard centers the cursor again. */
const RECENTER_WINDOW_MS = 2000;

/** Delay of the second centering, after the editor has shrunk for the keyboard. */
const RECENTER_DELAY_MS = 300;

/** Class on CodeMirror's bottom panel container while it holds the floating buttons. */
const FLOATING_PANELS_CLASS = 'journal-prayer-floating-panels';

/** Panel with the buttons of the missing sections and the bible reading. */
class SectionBar implements Panel {
	// Phones: at the bottom, where the thumb reaches and the floating view header does not cover it;
	// no bar there, only floating icon buttons over the text, the insert buttons in the "+" menu.
	readonly top = !Platform.isPhone;
	readonly dom = createDiv({ cls: this.top ? 'journal-prayer-bar' : 'journal-prayer-bar is-floating is-compact is-collapsed' });

	private readonly keyboard_observer: MutationObserver | null = null;
	private keyboard_open = false;
	/** Editor whose cursor to center again once the keyboard has opened, until `recenter_until_ms`. */
	private recenter_view: EditorView | null = null;
	private recenter_until_ms = 0;
	private readonly labels = Platform.isMobile ? new LongPressLabels(this.dom, BAR_LABEL_SELECTOR) : null;
	private readonly fit = new BarFit();

	constructor(
		view: EditorView,
		private readonly journal: Journal,
	) {
		this.render(view);
		// Floating buttons have a fixed layout; only the bar at the top adapts to its width.
		if (this.top) this.fit.watch(this.dom);
		if (!this.top) {
			// Obsidian mobile sets --keyboard-height inline on <html>; hide the bar while the keyboard is open.
			this.keyboard_observer = new MutationObserver(() => this.sync_keyboard());
			this.keyboard_observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
			this.sync_keyboard();
		}
	}

	/** Mark the panel container of the floating buttons (class instead of CSS :has). */
	mount(): void {
		if (!this.top) this.dom.parentElement?.addClass(FLOATING_PANELS_CLASS);
	}

	destroy(): void {
		if (!this.top) this.dom.parentElement?.removeClass(FLOATING_PANELS_CLASS);
		this.keyboard_observer?.disconnect();
		this.fit.disconnect();
	}

	/** Hide the bar while the on-screen keyboard is open; center the cursor again after an insert. */
	private sync_keyboard(): void {
		const height_px = parseFloat(document.documentElement.style.getPropertyValue('--keyboard-height')) || 0;
		const opened = height_px > 0 && !this.keyboard_open;
		this.keyboard_open = height_px > 0;
		this.dom.toggleClass('is-keyboard-open', this.keyboard_open);
		const view = this.recenter_view;
		if (!opened || !view || Date.now() > this.recenter_until_ms) return;
		this.recenter_view = null;
		// The editor shrinks a moment after the keyboard height is set: center now and once it has.
		const center = (): void => {
			if (!view.dom.isConnected) return;
			view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: 'center' }) });
		};
		window.requestAnimationFrame(center);
		window.setTimeout(center, RECENTER_DELAY_MS);
	}

	/** Center the cursor again if the keyboard opens soon (it shrinks the editor on mobile). */
	private recenter_on_keyboard(view: EditorView): void {
		if (this.top) return;
		this.recenter_view = view;
		this.recenter_until_ms = Date.now() + RECENTER_WINDOW_MS;
	}

	update(update: ViewUpdate): void {
		// Also redraw when the editor shows another journal note (kept panel, new neighbours).
		if (update.docChanged || update.startState.field(editorInfoField, false) !== update.state.field(editorInfoField, false))
			this.render(update.view);
	}

	/** Redraw the buttons from the current document. */
	private render(view: EditorView): void {
		const missing = this.journal.missing(view.state.doc.toJSON());
		const actions = this.journal.bible_section
			? [{ label: t('bible.button'), icon: bible_reading_icon(), on_click: () => void this.add_bible_reading(view) }]
			: [];
		const path = journal_file(view.state, this.journal);
		const date = path ? this.journal.date_of(path) : null;
		const nav: BarNav = {
			...(date ? this.journal.neighbours(date) : { prev: null, next: null }),
			go: (d: string) => void this.journal.open_day(d),
			create: date && date < format_date(new Date())
				? () => open_today(this.journal.app, this.journal, () => this.journal.app.workspace.getLeaf(false), { current: date, confirm: true })
				: undefined,
			overview: () => void open_journal_view(this.journal.app),
			labels: this.labels,
		};
		render_section_buttons(this.dom, missing, (id) => this.insert(view, id), actions, nav);
		this.fit.check();
	}

	/** Append the day's bible reading to the bible section (inserted first if missing). */
	private async add_bible_reading(view: EditorView): Promise<void> {
		const path = journal_file(view.state, this.journal);
		const date = path ? this.journal.date_of(path) : null;
		if (!path || !date) return;
		const lines = await this.journal.bible_lines(date, path, view.state.doc.toString());
		// The editor may show another file after the wait.
		if (lines.length === 0 || journal_file(view.state, this.journal) !== path) return;
		const sections = this.journal.sections;
		const insert = plan_insert(view.state.doc.toJSON(), sections, BIBLE_SECTION);
		if (insert) view.dispatch({ changes: { from: offset(view.state.doc, insert.pos), insert: insert.text } });
		const doc = view.state.doc;
		const edit = plan_append(doc.toJSON(), sections, BIBLE_SECTION, lines);
		if (!edit) return;
		const from = offset(doc, edit.from);
		const changes = { from, to: offset(doc, edit.to), insert: edit.text };
		view.dispatch({ changes, selection: { anchor: from + edit.text.trimEnd().length }, scrollIntoView: true });
		this.recenter_on_keyboard(view);
		view.focus();
	}

	/** Insert a section heading and put the cursor below it. */
	private insert(view: EditorView, id: string): void {
		const path = journal_file(view.state, this.journal);
		const doc = view.state.doc;
		const plan = plan_insert(doc.toJSON(), this.journal.sections, id);
		if (!path || !plan) return;
		const changes = view.state.changes({ from: offset(doc, plan.pos), insert: plan.text });
		const anchor = changes.apply(doc).line(plan.cursor.line + 1).from;
		view.dispatch({ changes, selection: { anchor }, scrollIntoView: true });
		this.recenter_on_keyboard(view);
		view.focus();
		this.journal.track(path, id);
	}
}

// ---------------------------------------------------------------- hints

/** Unsubscribe from recording changes, per hint element with a record button. */
const hint_unwatch = new WeakMap<HTMLElement, () => void>();

/**
 * Grey hint text in the first line below an empty section heading; with `record` also a button that
 * starts a voice note of marked-transcript at this place and shows while a recording runs.
 */
class HintWidget extends WidgetType {
	constructor(
		private readonly text: string,
		private readonly record: App | null,
	) {
		super();
	}

	eq(other: HintWidget): boolean {
		return other.text === this.text && (other.record === null) === (this.record === null);
	}

	toDOM(view: EditorView): HTMLElement {
		const el = createSpan({ cls: 'journal-prayer-hint', text: this.text });
		const app = this.record;
		if (!app) return el;
		const button = el.createEl('button', { cls: 'journal-prayer-hint-record' });
		create_record_parts(button);
		const show = (on: boolean) => show_recording(button, on, t('journal.voice_note_tooltip'));
		show(is_recording(app));
		hint_unwatch.set(el, watch_recording(app, show));
		// Keep the editor from moving the cursor or opening the keyboard on press.
		button.addEventListener('mousedown', (evt) => evt.preventDefault());
		button.addEventListener('click', (evt) => {
			evt.preventDefault();
			record_at(app, view, view.posAtDOM(el));
		});
		return el;
	}

	destroy(dom: HTMLElement): void {
		hint_unwatch.get(dom)?.();
		hint_unwatch.delete(dom);
	}

	ignoreEvent(): boolean {
		return true;
	}
}

/** Hints under empty section headings of journal notes; not part of the file. */
function section_hints(journal: Journal): Extension {
	/** Hint decorations for the current document. */
	const build = (view: EditorView): DecorationSet => {
		if (journal_file(view.state, journal) === null) return Decoration.none;
		const doc = view.state.doc;
		const ranges: Range<Decoration>[] = [];
		for (const section of find_sections(doc.toJSON(), journal.sections)) {
			const hint = journal.sections.find((s) => s.id === section.id)?.hint ?? '';
			// Needs an (empty) line below the heading inside the section.
			if (!section.empty || hint === '' || section.line + 1 >= section.end) continue;
			const pos = doc.line(section.line + 2).from;
			const record = section.id === VOICE_NOTE_SECTION && can_record(journal.app) ? journal.app : null;
			ranges.push(Decoration.widget({ widget: new HintWidget(hint, record), side: 1 }).range(pos));
		}
		return Decoration.set(ranges);
	};
	return ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = build(view);
			}

			update(update: ViewUpdate): void {
				if (update.docChanged) this.decorations = build(update.view);
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	);
}
