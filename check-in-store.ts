import { App, TFile } from 'obsidian';
import { CheckIn } from './check-in-types';

const DATE_FIELD = 'tbpedia-tracker-date';
const VALUE_FIELD = 'tbpedia-tracker-value';
const DEFAULT_VALUE = 1;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatCheckInDate(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function parseCheckInDate(raw: unknown): { key: string; date: Date } | null {
	if (raw instanceof Date) {
		if (Number.isNaN(raw.getTime())) return null;
		const key = formatCheckInDate(raw);
		const date = new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
		return { key, date };
	}

	if (typeof raw !== 'string') return null;
	const trimmed = raw.trim();
	const match = trimmed.match(DATE_PATTERN);
	if (!match) return null;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(year, month - 1, day);

	if (
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		return null;
	}

	return { key: trimmed, date };
}

export function parseCheckInValue(raw: unknown): number {
	if (typeof raw === 'number' && Number.isFinite(raw)) {
		return Math.trunc(raw);
	}
	if (typeof raw === 'string') {
		const trimmed = raw.trim();
		if (trimmed.length > 0) {
			const parsed = Number(trimmed);
			if (Number.isFinite(parsed)) {
				return Math.trunc(parsed);
			}
		}
	}
	return DEFAULT_VALUE;
}

export function parseCheckInsFromFrontmatter(
	frontmatter: Record<string, unknown> | undefined | null
): CheckIn[] {
	if (!frontmatter) return [];

	const rawDates = frontmatter[DATE_FIELD];
	if (rawDates === undefined || rawDates === null) return [];

	const dateList: unknown[] = Array.isArray(rawDates) ? rawDates : [rawDates];
	const rawValues = frontmatter[VALUE_FIELD];
	const valueList: unknown[] = Array.isArray(rawValues)
		? rawValues
		: rawValues !== undefined && rawValues !== null
			? [rawValues]
			: [];

	const seen = new Set<string>();
	const result: CheckIn[] = [];

	// Pair by index before deduplicating so duplicate dates do not shift values.
	for (let i = 0; i < dateList.length; i++) {
		const parsedDate = parseCheckInDate(dateList[i]);
		if (!parsedDate) continue;
		if (seen.has(parsedDate.key)) continue;

		seen.add(parsedDate.key);
		const value = parseCheckInValue(valueList[i]);
		result.push({ date: parsedDate.date, value });
	}

	return result;
}

export function applyCheckInToFrontmatter(
	frontmatter: Record<string, unknown>,
	day: Date,
	value: number
): 'added' | 'already-checked-in' {
	const rawDates = frontmatter[DATE_FIELD];
	const dateList: unknown[] = Array.isArray(rawDates)
		? [...rawDates]
		: rawDates !== undefined && rawDates !== null
			? [rawDates]
			: [];

	const rawValues = frontmatter[VALUE_FIELD];
	const valueList: unknown[] = Array.isArray(rawValues)
		? [...rawValues]
		: rawValues !== undefined && rawValues !== null
			? [rawValues]
			: [];

	const normalizedDates: string[] = [];
	const normalizedValues: number[] = [];

	for (let i = 0; i < dateList.length; i++) {
		const rawDate = dateList[i];
		const parsedDate = parseCheckInDate(rawDate);
		if (parsedDate) {
			normalizedDates.push(parsedDate.key);
			normalizedValues.push(parseCheckInValue(valueList[i]));
		} else if (typeof rawDate === 'string' && rawDate.trim().length > 0) {
			normalizedDates.push(rawDate.trim());
			normalizedValues.push(parseCheckInValue(valueList[i]));
		}
	}

	const dayKey = formatCheckInDate(day);
	if (normalizedDates.includes(dayKey)) {
		return 'already-checked-in';
	}

	normalizedDates.push(dayKey);
	normalizedValues.push(parseCheckInValue(value));

	frontmatter[DATE_FIELD] = normalizedDates;
	frontmatter[VALUE_FIELD] = normalizedValues;

	return 'added';
}

export function readCheckIns(app: App, file: TFile): CheckIn[] {
	const cache = app.metadataCache.getFileCache(file);
	return parseCheckInsFromFrontmatter(cache?.frontmatter);
}

export function hasCheckInOn(checkIns: CheckIn[], day: Date): boolean {
	const targetKey = formatCheckInDate(day);
	return checkIns.some((item) => formatCheckInDate(item.date) === targetKey);
}

export async function addCheckIn(
	app: App,
	file: TFile,
	day: Date,
	value: number
): Promise<'added' | 'already-checked-in'> {
	let outcome: 'added' | 'already-checked-in' = 'added';
	await app.fileManager.processFrontMatter(file, (frontmatter) => {
		outcome = applyCheckInToFrontmatter(frontmatter, day, value);
	});
	return outcome;
}
