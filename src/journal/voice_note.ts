/** Start a voice note of the plugin voice-notes at a place in a journal note (optional coupling). */

import type { EditorView } from '@codemirror/view';
import type { App } from 'obsidian';
import { has_command, run_command } from '../shared/commands';

/** Command of voice-notes that starts a recording; the text goes to the cursor at its start. */
const RECORD_COMMAND = 'voice-notes:toggle-recording';

/** Section whose empty hint line offers the recording. */
export const VOICE_NOTE_SECTION = 'evening';

/** True if voice-notes is enabled and its command can be run. */
export function can_record(app: App): boolean {
	return has_command(app, RECORD_COMMAND);
}

/** Put the cursor at `pos` (without focusing, so no keyboard opens) and start the recording. */
export function record_at(app: App, view: EditorView, pos: number): void {
	view.dispatch({ selection: { anchor: Math.min(pos, view.state.doc.length) } });
	run_command(app, RECORD_COMMAND);
}
