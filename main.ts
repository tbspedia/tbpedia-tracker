import { Editor, MarkdownView, Notice, Plugin, getLanguage } from 'obsidian';
// FORK(tbspedia): use check-in-store, check-in-types, and locales/index
import { CheckIn } from './check-in-types';
import { addCheckIn, hasCheckInOn, readCheckIns } from './check-in-store';
import {
	createPluralTranslator,
	createTranslator,
	isLanguageSetting,
	LocaleCode,
	LocaleKey,
	PluralTranslator,
	resolveEffectiveLocale,
	Translator,
} from './locales/index';
import { registerHeatmapLanguages } from './locales/heatmap-languages';
// END FORK
import { HeatmapRenderChild, ButtonsRenderChild, DailyOverviewRenderChild, MyGoalRenderChild } from './render-markdown-render-children';
import { EasyTrackerPluginSettings, DEFAULT_SETTINGS, EasyTrackerSettingTab } from './setting-tab';

export default class EasyTrackerPlugin extends Plugin {
	// FORK(tbspedia): stable command IDs for live localization refresh
	private static readonly COMMAND_IDS = [
		'insert-calendar-heatmap',
		'insert-check-in-component',
		'insert-single-check-in-component',
		'insert-daily-overview',
		'insert-my-goal',
	] as const;
	// END FORK

	settings: EasyTrackerPluginSettings;
	public locale: LocaleCode = 'en';
	public translator: Translator = createTranslator('en');
	// FORK(tbspedia): plural translator, per-file check-in throttle, and command registration state
	public pluralTranslator: PluralTranslator = createPluralTranslator('en');
	private lastCheckInTimes: Map<string, number> = new Map();
	private commandsRegistered = false;
	// END FORK

	public t(key: LocaleKey, vars?: Record<string, string | number>): string {
		return this.translator(key, vars);
	}

	private getSystemLocale(): string {
		// FORK(tbspedia): guard getLanguage on older hosts
		return typeof getLanguage === 'function' ? getLanguage() : '';
		// END FORK
	}

	public refreshLocale(): void {
		// FORK(tbspedia): resolve all 14 supported locales from setting override or Obsidian language
		const resolved = resolveEffectiveLocale(this.settings?.language ?? 'system', this.getSystemLocale());
		this.locale = resolved;
		this.translator = createTranslator(resolved);
		this.pluralTranslator = createPluralTranslator(resolved);
		if (this.commandsRegistered) {
			this.registerCommands();
		}
		// END FORK
		this.triggerRefresh();
	}

    public triggerRefresh(): void {
        this.app.workspace.trigger('tbpedia-tracker:refresh');
    }

	public triggerSettingsRefresh(): void {
		this.app.workspace.trigger('tbpedia-tracker-setting:refresh');
	}

	// FORK(tbspedia): resolve check-ins by sourcePath instead of active view editor
	public hasNoteFile(sourcePath: string): boolean {
		return Boolean(sourcePath && this.app.vault.getFileByPath(sourcePath));
	}

	public getCheckIns(sourcePath: string): CheckIn[] {
		if (!sourcePath) return [];
		const file = this.app.vault.getFileByPath(sourcePath);
		if (!file) return [];
		return readCheckIns(this.app, file);
	}

	public isCheckedInToday(sourcePath: string): boolean {
		const checkIns = this.getCheckIns(sourcePath);
		return hasCheckInOn(checkIns, new Date());
	}

	public async checkIn(sourcePath: string, value: number): Promise<boolean> {
		const file = sourcePath ? this.app.vault.getFileByPath(sourcePath) : null;
		if (!file) {
			new Notice(this.t('notice.noteUnavailable'));
			return false;
		}

		const now = Date.now();
		const lastTime = this.lastCheckInTimes.get(file.path) ?? 0;
		if (now - lastTime < 1000) {
			new Notice(this.t('notice.checkInTooFast'));
			return false;
		}
		this.lastCheckInTimes.set(file.path, now);

		try {
			const outcome = await addCheckIn(this.app, file, new Date(), value);
			if (outcome === 'already-checked-in') {
				new Notice(this.t('notice.alreadyCheckedIn'));
				return false;
			}
			return true;
		} catch (error) {
			console.error('tbpedia-tracker: failed to save check-in', error);
			new Notice(this.t('notice.checkInFailed'));
			return false;
		}
	}
	// END FORK

	async onload() {
		// FORK(tbspedia): register extra heatmap languages and refresh once metadataCache resolves
		registerHeatmapLanguages();
		this.registerEvent(this.app.metadataCache.on('resolved', () => {
			this.triggerRefresh();
		}));
		// END FORK

		// Load settings (includes migration from legacy weakStart)
		await this.loadSettings();
		this.refreshLocale();

		this.registerMarkdownCodeBlockProcessor('tbpedia-tracker-my-goal', (source, el, ctx) => {
			// FORK(tbspedia): render via MyGoalRenderChild for live locale refresh
			ctx.addChild(new MyGoalRenderChild(this, el, source));
			// END FORK
		});

		// Render a yearly calendar heatmap from entries in the current note
		this.registerMarkdownCodeBlockProcessor('tbpedia-tracker-year-calendar-heatmap', (source, el, ctx) => {
			// FORK(tbspedia): pass ctx.sourcePath
			ctx.addChild(new HeatmapRenderChild(this, el, source, ctx.sourcePath));
			// END FORK
		});

		// Render a group of buttons that insert today's entry with a value
		// Example:
		// ```buttons
		//  Little | 1
		//  Enough | 2
		//  More   | 3
		// ```
		this.registerMarkdownCodeBlockProcessor("tbpedia-tracker-buttons", (source, el, ctx) => {
			// FORK(tbspedia): pass ctx.sourcePath
			ctx.addChild(new ButtonsRenderChild(this, el, source, ctx.sourcePath));
			// END FORK
		});

		this.registerMarkdownCodeBlockProcessor("tbpedia-tracker-daily-overview", (_source, el, ctx) => {
			// FORK(tbspedia): pass ctx.sourcePath
			ctx.addChild(new DailyOverviewRenderChild(this, el, ctx.sourcePath));
			// END FORK
		});

		// FORK(tbspedia): register localized commands (re-registered on language change)
		this.registerCommands();
		// END FORK

		// Settings tab
		this.addSettingTab(new EasyTrackerSettingTab(this.app, this));
	}

	// FORK(tbspedia): register/re-register commands so command palette labels update live
	private registerCommands(): void {
		if (this.commandsRegistered) {
			if (typeof this.removeCommand !== 'function') {
				return;
			}
			for (const id of EasyTrackerPlugin.COMMAND_IDS) {
				this.removeCommand(id);
			}
		}

		// FORK(tbspedia): preserve and normalize callout/blockquote prefix when inserting blocks
		const insertLinesInContext = (editor: Editor, lines: string[]): void => {
			const from = editor.getCursor('from');
			const to = editor.getCursor('to');
			const currentLine = editor.getLine(from.line) || '';
			const match = currentLine.match(/^\s*((?:>\s*)+)/);
			if (!match) {
				editor.replaceSelection(lines.join('\n'));
				return;
			}
			const depth = (match[1].match(/>/g) || []).length;
			const prefix = '> '.repeat(depth);
			const blankPrefix = prefix.trimEnd();
			const formatLine = (line: string): string => (line === '' ? blankPrefix : `${prefix}${line}`);
			const isEmptySelection = from.line === to.line && from.ch === to.ch;
			const beforeCursor = currentLine.slice(0, from.ch);
			const afterCursor = from.line === to.line ? currentLine.slice(to.ch) : '';
			const contentBeforeCursor = beforeCursor.replace(/^\s*(?:>\s*)+/, '');
			const lineContent = currentLine.replace(/^\s*(?:>\s*)+/, '');

			if (isEmptySelection && lineContent.trim() === '') {
				editor.replaceRange(
					lines.map(formatLine).join('\n'),
					{ line: from.line, ch: 0 },
					{ line: from.line, ch: currentLine.length }
				);
				return;
			}

			if (contentBeforeCursor.length === 0) {
				if (from.ch === 0) {
					if (isEmptySelection) {
						editor.replaceRange(`${lines.map(formatLine).join('\n')}\n`, from, from);
					} else {
						const suffix = from.line === to.line && afterCursor.trim() !== '' ? `\n${prefix}` : '';
						editor.replaceSelection(`${lines.map(formatLine).join('\n')}${suffix}`);
					}
				} else {
					const replaceEnd = isEmptySelection ? Math.max(from.ch, match[0].length) : to.ch;
					const trailing = from.line === to.line && currentLine.slice(replaceEnd).trim() !== '' ? `\n${prefix}` : '';
					editor.replaceRange(
						`${lines.map(formatLine).join('\n')}${trailing}`,
						{ line: from.line, ch: 0 },
						{ line: to.line, ch: replaceEnd }
					);
				}
				return;
			}

			const bodyLines = lines[0] === '' ? lines.slice(1) : lines;
			const trailing = from.line === to.line && afterCursor.trim() !== '' ? `\n${prefix}` : '';
			editor.replaceSelection(`\n${bodyLines.map(formatLine).join('\n')}${trailing}`);
		};
		// END FORK

		// Insert a bare heatmap block
		this.addCommand({
			id: 'insert-calendar-heatmap',
			name: this.t('command.insertCalendarHeatmap'),
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				insertLinesInContext(editor, [
					'```tbpedia-tracker-year-calendar-heatmap',
					'```',
					'',
				]);
			}
		});

		// Insert a heatmap + three preset buttons (1..3)
		this.addCommand({
			id: 'insert-check-in-component',
			name: this.t('command.insertCheckInComponent'),
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				insertLinesInContext(editor, [
					'',
					'```tbpedia-tracker-daily-overview', '```',
					'```tbpedia-tracker-year-calendar-heatmap', '```',
					'```tbpedia-tracker-buttons',
					`  ${this.t('snippet.justABit')} | 1`,
					`  ${this.t('snippet.gotItDone')} | 2`,
					`  ${this.t('snippet.didExtra')} | 3`,
					'```',
					'```tbpedia-tracker-my-goal', this.t('card.goalPlaceholder'), '```',
					''
				]);
			},
		});

		// Insert a heatmap + single check-in button
		this.addCommand({
			id: 'insert-single-check-in-component',
			name: this.t('command.insertSingleCheckInComponent'),
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				insertLinesInContext(editor, [
					'',
					'```tbpedia-tracker-daily-overview', '```',
					'```tbpedia-tracker-year-calendar-heatmap', '```',
					'```tbpedia-tracker-buttons',
					`  ${this.t('snippet.checkIn')} | 1`,
					'```',
					'```tbpedia-tracker-my-goal', this.t('card.goalPlaceholder'), '```',
					''
				]);
			},
		});

		this.addCommand({
			id: 'insert-daily-overview',
			name: this.t('command.insertDailyOverview'),
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				insertLinesInContext(editor, ['```tbpedia-tracker-daily-overview', '```', '']);
			},
		});

		this.addCommand({
			id: 'insert-my-goal',
			name: this.t('command.insertMyGoal'),
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				insertLinesInContext(editor, ['```tbpedia-tracker-my-goal', this.t('card.goalPlaceholder'), '```', '']);
			},
		});

		this.commandsRegistered = true;
	}
	// END FORK

	onunload() { }

	// Load settings and migrate legacy weakStart -> weekStart
	async loadSettings() {
		const data = await this.loadData();
		const legacy = data?.weakStart; // legacy field (string '0'|'1')
		const migrated = typeof legacy !== 'undefined'
			? (parseInt(String(legacy)) === 0 ? 0 : 1)
			: undefined;
		const overrides: Partial<EasyTrackerPluginSettings> = {};

		if (typeof data?.weekStart === 'number') {
			overrides.weekStart = data.weekStart === 0 ? 0 : 1;
		}

		if (typeof migrated !== 'undefined') {
			overrides.weekStart = migrated;
		}

		// FORK(tbspedia): load and validate interface language preference
		if (isLanguageSetting(data?.language)) {
			overrides.language = data.language;
		} else if (data?.language === 'auto') {
			overrides.language = 'system';
		}
		// END FORK

		this.settings = {
			...DEFAULT_SETTINGS,
			...overrides,
		};
	}

	async saveSettings() {
		await this.saveData(this.settings);
        this.triggerSettingsRefresh();
	}
}
