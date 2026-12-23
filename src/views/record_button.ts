/** Record button of marked-transcript (day review, impressions) that shows whether a recording runs. */

import { setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';

/** Icon and label of an empty record button; call `show_recording` to fill them. */
export function create_record_parts(button: HTMLElement): void {
	button.createSpan({ cls: 'journal-prayer-hint-record-icon' });
	button.createSpan({ cls: 'journal-prayer-record-label' });
}

/** Show whether a recording runs: "Stop" (red, pulsing) or "Record" with `idle_tooltip`. */
export function show_recording(button: HTMLElement, recording: boolean, idle_tooltip: string): void {
	button.toggleClass('is-recording', recording);
	const icon = button.querySelector<HTMLElement>('.journal-prayer-hint-record-icon');
	if (icon) setIcon(icon, recording ? 'square' : 'mic');
	button.querySelector('.journal-prayer-record-label')?.setText(t(recording ? 'prayer.view.impression_stop' : 'journal.voice_note'));
	setTooltip(button, recording ? t('prayer.view.impression_stop_tooltip') : idle_tooltip);
}
