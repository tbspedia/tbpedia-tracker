import { en as upstreamEn } from '../locales';

/* eslint-disable @typescript-eslint/no-unused-vars */
const {
	'notice.onlyCheckInInEditMode': _removedEditMode,
	'notice.editorUnavailable': _removedEditor,
	'notice.noActiveMarkdownView': _removedActiveView,
	'overview.streakValue': _removedStreakValue,
	...baseEn
} = upstreamEn;
/* eslint-enable @typescript-eslint/no-unused-vars */

export const en = {
	...baseEn,
	'notice.checkInFailed': 'Could not save check-in. Please check the note frontmatter.',
	'notice.noteUnavailable': 'Check-in is only available inside a note file.',
	'setting.languageName': 'Interface language',
	'setting.languageDescription': 'Choose the language used by the plugin interface',
	'setting.language.system': 'Follow Obsidian language',
	'overview.streakValue.one': '{{count}} day',
	'overview.streakValue.other': '{{count}} days',
} as const;

export type LocaleKey = keyof typeof en;
