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
import { bo } from './bo';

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
	| 'th'
	| 'bo';

export type LanguageSetting = 'system' | LocaleCode;

export const SUPPORTED_LOCALES: readonly LocaleCode[] = [
	'ja',
	'en',
	'fr',
	'es',
	'de',
	'nl',
	'sv',
	'ko',
	'zh-TW',
	'zh-CN',
	'vi',
	'id',
	'th',
	'bo',
] as const;

export const LANGUAGE_LABELS: Record<LocaleCode, string> = {
	ja: '日本語',
	en: 'English',
	fr: 'Français',
	es: 'Español',
	de: 'Deutsch',
	nl: 'Nederlands',
	sv: 'Svenska',
	ko: '한국어',
	'zh-TW': '繁體中文',
	'zh-CN': '简体中文',
	vi: 'Tiếng Việt',
	id: 'Bahasa Indonesia',
	th: 'ไทย',
	bo: 'བོད་སྐད',
};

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
	bo,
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
	'bo',
]);

export type Translator = (key: LocaleKey, vars?: Record<string, string | number>) => string;
export type PluralTranslator = (baseKey: 'overview.streakValue', count: number) => string;

export const isSupportedLocale = (value: unknown): value is LocaleCode => {
	return typeof value === 'string' && Object.prototype.hasOwnProperty.call(DICTIONARIES, value);
};

export const isLanguageSetting = (value: unknown): value is LanguageSetting => {
	return value === 'system' || isSupportedLocale(value);
};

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

export const resolveEffectiveLocale = (
	preference: LanguageSetting | unknown,
	obsidianLanguage?: string
): LocaleCode => {
	if (isSupportedLocale(preference)) {
		return preference;
	}
	return resolveLocale(obsidianLanguage);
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
