import { type App, Platform } from 'obsidian';
import { t } from '../i18n';

/** Local-storage key of the device name; stored per device, not in the synced data.json. */
const KEY = 'journal-prayer-device';
const SCHEMA_VERSION = 1;

/** Device name as a safe file name: no path or link characters, single line. */
export function clean_device_name(name: string): string {
	return name
		.replace(/[\\/:*?"<>|#^[\]\r\n]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/^\.+/, '');
}

/** Suggested device name by platform. */
function default_device_name(): string {
	if (Platform.isTablet) return t('device.tablet');
	if (Platform.isPhone) return t('device.phone');
	return t('device.computer');
}

/** Name of this device for its prayer log file. */
export function load_device_name(app: App): string {
	const stored: unknown = app.loadLocalStorage(KEY);
	if (typeof stored === 'object' && stored !== null && 'name' in stored && typeof stored.name === 'string') {
		const name = clean_device_name(stored.name);
		if (name !== '') return name;
	}
	return default_device_name();
}

/** Store the device name on this device; an invalid name resets to the suggestion. */
export function save_device_name(app: App, name: string): void {
	const clean = clean_device_name(name);
	app.saveLocalStorage(KEY, clean === '' ? null : { schemaVersion: SCHEMA_VERSION, name: clean });
}
