/** Yes/no question before a destructive action. */

import { type App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';

/** Dialog with a message, "Cancel" and a red confirm button; `on_confirm` runs once. */
export class ConfirmModal extends Modal {
	constructor(
		app: App,
		private readonly title: string,
		private readonly message: string,
		private readonly button: string,
		private readonly on_confirm: () => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle(this.title);
		this.contentEl.createEl('p', { text: this.message });
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText(t('common.cancel')).onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText(this.button)
					.setDestructive()
					.setCta()
					.onClick(() => {
						this.close();
						this.on_confirm();
					}),
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
