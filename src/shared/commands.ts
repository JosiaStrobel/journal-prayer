/** Running commands of other plugins through the undocumented `app.commands` (with fallback). */

import type { App, Command } from 'obsidian';

/** Part of the internal command registry; each member optional, so a changed API means "not available". */
interface CommandsApi {
	commands?: Record<string, Command>;
	findCommand?: (id: string) => Command | undefined;
	executeCommandById?: (id: string) => boolean;
}

/** The internal command registry, or null if it is not available in this Obsidian version. */
function commands_api(app: App): CommandsApi | null {
	// `commands` is internal and not in the type definitions.
	const api = (app as App & { commands?: CommandsApi }).commands;
	return api && typeof api.executeCommandById === 'function' ? api : null;
}

/** True if the command is registered (plugin enabled) and can be run. */
export function has_command(app: App, id: string): boolean {
	const api = commands_api(app);
	if (!api) return false;
	return (typeof api.findCommand === 'function' ? api.findCommand(id) : api.commands?.[id]) !== undefined;
}

/** Run a command; false if it is missing or failed. */
export function run_command(app: App, id: string): boolean {
	try {
		return has_command(app, id) && (commands_api(app)?.executeCommandById?.(id) ?? false);
	} catch (error) {
		console.error(`journal-prayer: running command ${id} failed`, error);
		return false;
	}
}
