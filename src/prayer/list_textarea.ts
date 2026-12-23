import { setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';
import { first_icon } from '../views/icons';
import { LongPressLabels } from '../views/long_press_labels';
import { indent_lines, list_enter, type TextState, toggle_list } from './list_text';

/**
 * List editing for a request text area: buttons "List", "Indent", "Outdent" above it (the tablet
 * has no Tab key), Enter continues or ends a list, Tab / Shift+Tab indent on the desktop.
 * The area shows `• `; convert with `to_bullets` / `from_bullets` when filling and reading it.
 */
export function attach_list_editing(area: HTMLTextAreaElement): void {
	area.addClass('journal-prayer-list-area');
	const bar = createDiv({ cls: 'journal-prayer-list-bar' });
	area.before(bar);
	// Bar above the area instead of beside it (class instead of CSS :has).
	area.parentElement?.addClass('journal-prayer-list-control');
	const labels = new LongPressLabels(bar);
	const apply = (next: TextState | null): boolean => {
		if (next === null) return false;
		area.value = next.value;
		area.setSelectionRange(next.start, next.end);
		// Text components listen to `input`.
		area.dispatchEvent(new Event('input'));
		return true;
	};
	const current = (): TextState => ({ value: area.value, start: area.selectionStart, end: area.selectionEnd });
	const button = (icon: string, label: string, run: () => TextState | null): void => {
		const el = bar.createEl('button', { cls: 'clickable-icon is-icon-only', attr: { 'aria-label': label, type: 'button' } });
		setIcon(el, icon);
		setTooltip(el, label);
		// Keep focus and selection in the text area.
		el.addEventListener('pointerdown', (evt) => evt.preventDefault());
		el.addEventListener('mousedown', (evt) => evt.preventDefault());
		el.addEventListener('click', () => {
			if (labels.consume_click()) return;
			apply(run());
			area.focus();
		});
	};
	button('list', t('prayer.request.list_toggle'), () => toggle_list(current()));
	button(first_icon('list-indent-increase', 'indent-increase', 'indent'), t('prayer.request.list_indent'), () => indent_lines(current(), 1));
	button(first_icon('list-indent-decrease', 'indent-decrease', 'outdent'), t('prayer.request.list_outdent'), () => indent_lines(current(), -1));
	area.addEventListener('keydown', (evt) => {
		if (evt.isComposing || evt.altKey || evt.ctrlKey || evt.metaKey) return;
		if (evt.key === 'Enter' && !evt.shiftKey) {
			if (apply(list_enter(current()))) evt.preventDefault();
		} else if (evt.key === 'Tab') {
			const state = current();
			// On the first line Tab keeps moving the focus.
			if (!state.value.slice(0, state.end).includes('\n')) return;
			evt.preventDefault();
			apply(indent_lines(state, evt.shiftKey ? -1 : 1));
		}
	});
}
