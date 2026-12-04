import type { SectionDef } from '../settings';

/** A button after the section buttons, e.g. "Bible reading". */
export interface BarAction {
	label: string;
	on_click: () => void;
}

/** Add a button that keeps the editor focused, so the keyboard on mobile does not close and reopen. */
function add_button(el: HTMLElement, cls: string, text: string, on_click: () => void): void {
	const button = el.createEl('button', { cls, text });
	button.addEventListener('mousedown', (event) => event.preventDefault());
	button.addEventListener('click', on_click);
}

/** Fill `el` with one button per section (a tap calls `on_pick` with its id), then the actions. */
export function render_section_buttons(
	el: HTMLElement,
	sections: readonly SectionDef[],
	on_pick: (id: string) => void,
	actions: readonly BarAction[] = [],
): void {
	el.empty();
	for (const section of sections) {
		add_button(el, 'journal-prayer-section-button', section.heading, () => on_pick(section.id));
	}
	for (const action of actions) add_button(el, 'journal-prayer-action-button', action.label, action.on_click);
}
