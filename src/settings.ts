/** Current version of the stored settings format. */
export const SETTINGS_SCHEMA_VERSION = 1;

/** Plugin settings as stored in data.json. */
export interface PluginSettings {
	schemaVersion: number;
	/** Example setting; replace with real ones. */
	exampleFlag: boolean;
}

/** Defaults for missing or invalid settings. */
export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	exampleFlag: false,
};

/** True for plain objects. */
function is_record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate raw stored data, migrate old schema versions and fill in defaults. */
export function parse_settings(raw: unknown): PluginSettings {
	const settings: PluginSettings = { ...DEFAULT_SETTINGS };
	if (!is_record(raw)) return settings;
	// Migrate older schema versions here, then copy validated fields from raw.
	if (typeof raw.exampleFlag === 'boolean') settings.exampleFlag = raw.exampleFlag;
	return settings;
}
