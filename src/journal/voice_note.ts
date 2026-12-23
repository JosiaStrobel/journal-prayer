/** Start a voice note of the plugin marked-transcript at a place in a journal note (optional coupling). */

import type { EditorView } from '@codemirror/view';
import type { App } from 'obsidian';
import { has_command, run_command } from '../shared/commands';
import { marked_transcript_api } from '../shared/marked_transcript';

/** Command of marked-transcript that starts a recording; the text goes to the cursor at its start. */
const RECORD_COMMAND = 'marked-transcript:toggle-recording';

/** Section whose empty hint line offers the recording. */
export const VOICE_NOTE_SECTION = 'evening';

/** True if marked-transcript is enabled and its command can be run. */
export function can_record(app: App): boolean {
	return has_command(app, RECORD_COMMAND);
}

/**
 * Call `listener` when a recording of marked-transcript starts or ends; returns the unsubscribe (a no-op
 * if marked-transcript offers no such API).
 */
export function watch_recording(app: App, listener: (recording: boolean) => void): () => void {
	return marked_transcript_api(app)?.on_recording_change?.(listener) ?? (() => {});
}

/** True while marked-transcript records (false if its API is missing). */
export function is_recording(app: App): boolean {
	return marked_transcript_api(app)?.is_recording() ?? false;
}

/** Put the cursor at `pos` (without focusing, so no keyboard opens) and start the recording. */
export function record_at(app: App, view: EditorView, pos: number): void {
	view.dispatch({ selection: { anchor: Math.min(pos, view.state.doc.length) } });
	run_command(app, RECORD_COMMAND);
}
