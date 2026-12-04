import { en, LocaleKey } from './en';
import { ja } from './ja';
import { fr } from './fr';
import { es } from './es';
import { de } from './de';
import { nl } from './nl';
import { sv } from './sv';
import { ko } from './ko';
import { zhTW } from './zh-TW';
import { zhCN } from './zh-CN';
import { vi } from './vi';
import { id } from './id';
import { th } from './th';

export type LocaleCode =
	| 'ja'
	| 'en'
	| 'fr'
	| 'es'
	| 'de'
	| 'nl'
	| 'sv'
	| 'ko'
	| 'zh-TW'
	| 'zh-CN'
	| 'vi'
	| 'id'
	| 'th';

export type { LocaleKey };

const DICTIONARIES: Record<LocaleCode, Record<LocaleKey, string>> = {
	ja,
	en,
	fr,
	es,
	de,
	nl,
	sv,
	ko,
	'zh-TW': zhTW,
	'zh-CN': zhCN,
	vi,
	id,
	th,
};

const FALLBACK_LOCALE: LocaleCode = 'en';
const PLACEHOLDER_PATTERN = /\{\{\s*(\w+)\s*\}\}/g;

const SUPPORTED_BASE_LOCALES: ReadonlySet<string> = new Set<string>([
	'ja',
	'en',
	'fr',
	'es',
	'de',
	'nl',
	'sv',
	'ko',
	'vi',
	'id',
	'th',
]);

export type Translator = (key: LocaleKey, vars?: Record<string, string | number>) => string;
export type PluralTranslator = (baseKey: 'overview.streakValue', count: number) => string;

export const resolveLocale = (obsidianLanguage?: string): LocaleCode => {
	if (!obsidianLanguage) return FALLBACK_LOCALE;
	const normalized = obsidianLanguage.trim().toLowerCase().replace(/_/g, '-');
	if (!normalized) return FALLBACK_LOCALE;

	if (normalized === 'zh-tw' || normalized === 'zh-hk' || normalized === 'zh-mo' || normalized === 'zh-hant' || normalized.startsWith('zh-hant-')) {
		return 'zh-TW';
	}
	if (normalized === 'zh' || normalized.startsWith('zh-')) {
		return 'zh-CN';
	}

	if (normalized === 'in' || normalized.startsWith('in-')) {
		return 'id';
	}

	const base = normalized.split('-')[0];
	if (SUPPORTED_BASE_LOCALES.has(base)) {
		return base as LocaleCode;
	}

	return FALLBACK_LOCALE;
};

export const createTranslator = (locale: LocaleCode): Translator => {
	return (key, vars) => {
		const dictionary = DICTIONARIES[locale] ?? DICTIONARIES[FALLBACK_LOCALE];
		const fallback = DICTIONARIES[FALLBACK_LOCALE];
		const template = dictionary[key] ?? fallback[key] ?? String(key);
		if (!vars) return template;
		return template.replace(PLACEHOLDER_PATTERN, (match, token) => {
			if (Object.prototype.hasOwnProperty.call(vars, token)) {
				const value = vars[token];
				return value === undefined || value === null ? '' : String(value);
			}
			return match;
		});
	};
};

export const createPluralTranslator = (locale: LocaleCode): PluralTranslator => {
	const t = createTranslator(locale);
	let pluralRules: Intl.PluralRules | null = null;
	try {
		if (typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function') {
			pluralRules = new Intl.PluralRules(locale);
		}
	} catch {
		pluralRules = null;
	}

	return (baseKey, count) => {
		const category = pluralRules ? pluralRules.select(count) : (count === 1 ? 'one' : 'other');
		const key = (category === 'one' ? `${baseKey}.one` : `${baseKey}.other`) as LocaleKey;
		return t(key, { count: String(count) });
	};
};
