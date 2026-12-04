/** English UI texts; reference for all other languages. Placeholders: {name}. */
const en = {
	'bible.button': 'Bible reading',
	'bible.read_label': 'Read',
	'bible.note_alias': 'Bible reading · {plan}',
	'notice.no_new_reading': 'No new bible reading on {date}.',
	'command.open_today': "Today's journal entry",
	'day.empty': 'No entry yet. Pick a section to start.',
	'notice.create_failed': 'Could not create the journal entry.',
	'settings.group.journal': 'Journal',
	'settings.journal_folder.name': 'Journal folder',
	'settings.journal_folder.desc': 'Notes are stored as <folder>/<year>/<date>.md.',
	'settings.sections.heading': 'Sections',
	'settings.sections.desc':
		'Heading in the note and hint shown under an empty heading. Renaming does not change existing notes.',
	'settings.sections.empty': 'No sections.',
	'settings.sections.add': 'Add section',
	'settings.sections.heading_placeholder': 'Heading',
	'settings.sections.hint_placeholder': 'Hint (optional)',
	'settings.sections.new_heading': 'New section',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
export default en;
