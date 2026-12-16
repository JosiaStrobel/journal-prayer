/** Question with several answer buttons. */

import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';

/** One answer button; `cta` marks the suggested answer. */
export interface Choice {
	text: string;
	cta?: boolean;
	on_choose: () => void;
}

/** Dialog with a message, "Cancel" and one button per choice; the chosen action runs once. */
export class ChoiceModal extends Modal {
	constructor(
		app: App,
		private readonly title: string,
		private readonly message: string,
		private readonly choices: readonly Choice[],
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle(this.title);
		this.contentEl.createEl('p', { text: this.message });
		const setting = new Setting(this.contentEl).addButton((b) =>
			b.setButtonText(t('common.cancel')).onClick(() => this.close()),
		);
		for (const choice of this.choices) {
			setting.addButton((b) => {
				b.setButtonText(choice.text).onClick(() => {
					this.close();
					choice.on_choose();
				});
				if (choice.cta) b.setCta();
			});
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
