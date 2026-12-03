import type { SectionDef } from '../settings';

/** Fill `el` with one button per section; a tap calls `on_pick` with the section id. */
export function render_section_buttons(
	el: HTMLElement,
	sections: readonly SectionDef[],
	on_pick: (id: string) => void,
): void {
	el.empty();
	for (const section of sections) {
		const button = el.createEl('button', { cls: 'journal-prayer-section-button', text: section.heading });
		// Keep the editor focused, so the keyboard on mobile does not close and reopen.
		button.addEventListener('mousedown', (event) => event.preventDefault());
		button.addEventListener('click', () => on_pick(section.id));
	}
}
