import { zhCN as upstreamZhCN } from '../locales';
import type { LocaleKey } from './en';

/* eslint-disable @typescript-eslint/no-unused-vars */
const {
	'notice.onlyCheckInInEditMode': _removedEditMode,
	'notice.editorUnavailable': _removedEditor,
	'notice.noActiveMarkdownView': _removedActiveView,
	'overview.streakValue': _removedStreakValue,
	...baseZhCN
} = upstreamZhCN;
/* eslint-enable @typescript-eslint/no-unused-vars */

export const zhCN: Record<LocaleKey, string> = {
	...baseZhCN,
	'notice.checkInFailed': '无法保存打卡，请检查笔记的 Frontmatter 格式。',
	'notice.noteUnavailable': '仅可在笔记文件内进行打卡。',
	'setting.languageName': '界面语言',
	'setting.languageDescription': '选择插件界面使用的语言',
	'setting.language.system': '跟随 Obsidian 语言',
	'overview.streakValue.one': '{{count}} 天',
	'overview.streakValue.other': '{{count}} 天',
};
