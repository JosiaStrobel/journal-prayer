import { type App, normalizePath, Notice, type TFile } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import { ensure_folder } from '../shared/vault';
import { load_device_name } from './device';
import { add_to_log, is_newer_log, log_line, parse_log, remove_from_log } from './prayer_log';

/** Prayer logs in the vault: one file per device, read together. */
export class PrayerLogStore {
	constructor(
		private readonly app: App,
		private readonly settings: () => PluginSettings,
	) {}

	/** Folder of the logs. */
	get folder(): string {
		return normalizePath(this.settings().prayerLogFolder);
	}

	/** True if the path is a log file. */
	is_log(path: string): boolean {
		return path.startsWith(`${this.folder}/`) && path.endsWith('.md');
	}

	/** Path of this device's log. */
	private own_path(): string {
		return normalizePath(`${this.folder}/${load_device_name(this.app)}.md`);
	}

	/** Path of the file a log link points to, or null if it does not resolve. */
	private resolve(link: string, log_path: string): string | null {
		return this.app.metadataCache.getFirstLinkpathDest(link, log_path)?.path ?? null;
	}

	/** Dates of all prayers per prayer note path, from the logs of all devices. */
	async prayers(): Promise<Map<string, string[]>> {
		const result = new Map<string, string[]>();
		const files = this.app.vault.getMarkdownFiles().filter((f) => this.is_log(f.path));
		for (const file of files) {
			for (const entry of parse_log(await this.app.vault.cachedRead(file))) {
				const path = this.resolve(entry.link, file.path);
				if (path) result.set(path, [...(result.get(path) ?? []), entry.date]);
			}
		}
		return result;
	}

	/** Log a prayer for `file` on `date`, or take back this device's entry of that date. */
	async toggle(file: TFile, date: string, prayed_on_date: boolean): Promise<void> {
		const path = this.own_path();
		const own = this.app.vault.getFileByPath(path);
		try {
			if (own && is_newer_log(await this.app.vault.read(own))) {
				new Notice(t('notice.log_newer'));
				return;
			}
			if (prayed_on_date) return await this.take_back(own, file, date);
			const line = log_line(date, this.app.metadataCache.fileToLinktext(file, path, true));
			if (own) await this.app.vault.process(own, (text) => add_to_log(text, line));
			else {
				await ensure_folder(this.app, this.folder);
				await this.app.vault.create(path, add_to_log('', line));
			}
		} catch (error) {
			new Notice(t('notice.log_failed'));
			console.error('journal-prayer: writing the prayer log failed', error);
		}
	}

	/** Remove this device's entry; a prayer logged on another device stays (with a notice). */
	private async take_back(own: TFile | null, file: TFile, date: string): Promise<void> {
		const is_target = (link: string): boolean => this.resolve(link, own?.path ?? '') === file.path;
		const text = own ? await this.app.vault.read(own) : '';
		if (!own || remove_from_log(text, date, is_target) === text) {
			new Notice(t('notice.prayed_elsewhere'));
			return;
		}
		await this.app.vault.process(own, (current) => remove_from_log(current, date, is_target));
	}
}
