/** English UI texts; reference for all other languages. Placeholders: {name}. */
const en = {
	'command.hello': 'Say hello',
	'notice.hello': 'Hello from {plugin}.',
	'settings.example.name': 'Example setting',
	'settings.example.desc': 'Placeholder, replace with real settings.',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
export default en;
