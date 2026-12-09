/** Play buttons for audio files: one plays at a time, the buttons show play or pause. */

import { setIcon, setTooltip } from 'obsidian';
import { t } from '../i18n';

/** Class of the play buttons, to update all of them (also after a redraw). */
const BUTTON_CLASS = 'journal-prayer-audio-button';

/** Plays one audio file at a time; owned by a view, `stop()` on close. */
export class AudioPlayer {
	private audio: HTMLAudioElement | null = null;
	/** Resource URL of the current file. */
	private src = '';

	/** Play button for the resource URL `src` (`vault.getResourcePath`) labeled `name`. */
	button(parent: HTMLElement, src: string, name: string): HTMLElement {
		const button = parent.createEl('button', { cls: `clickable-icon ${BUTTON_CLASS}` });
		button.dataset.src = src;
		button.createSpan({ cls: 'journal-prayer-audio-icon' });
		this.show(button);
		setTooltip(button, t('prayer.view.play_audio', { name }));
		// Keep the press of the surrounding entry (menu) from starting.
		button.addEventListener('pointerdown', (evt) => evt.stopPropagation());
		button.addEventListener('click', (evt) => {
			evt.stopPropagation();
			void this.toggle(src);
		});
		return button;
	}

	/** Stop playing and release the file. */
	stop(): void {
		this.audio?.pause();
		this.audio = null;
		this.src = '';
		this.refresh();
	}

	/** Play `src`, or pause/resume it if it is the current file. */
	private async toggle(src: string): Promise<void> {
		if (this.audio && this.src === src) {
			if (this.audio.paused) await this.play();
			else this.audio.pause();
			return;
		}
		this.stop();
		const audio = new Audio(src);
		for (const type of ['play', 'pause', 'ended'] as const) audio.addEventListener(type, () => this.refresh());
		this.audio = audio;
		this.src = src;
		await this.play();
	}

	/** Start the current audio; errors (unsupported format, missing file) go to the console. */
	private async play(): Promise<void> {
		try {
			await this.audio?.play();
		} catch (error) {
			console.error('journal-prayer: playing audio failed', error);
			this.stop();
		}
	}

	/** True while `src` plays. */
	private playing(src: string): boolean {
		return this.audio !== null && this.src === src && !this.audio.paused;
	}

	/** Play or pause icon on a button. */
	private show(button: HTMLElement): void {
		const on = this.playing(button.dataset.src ?? '');
		button.toggleClass('is-playing', on);
		const icon = button.querySelector<HTMLElement>('.journal-prayer-audio-icon');
		if (icon) setIcon(icon, on ? 'pause' : 'play');
	}

	/** Update all play buttons in the window. */
	private refresh(): void {
		activeDocument.querySelectorAll<HTMLElement>(`.${BUTTON_CLASS}`).forEach((b) => this.show(b));
	}
}
