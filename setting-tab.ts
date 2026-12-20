import { App, PluginSettingTab, Setting } from 'obsidian';
import EasyTrackerPlugin from './main';
// FORK(tbspedia): import language metadata and validation helpers
import {
	LANGUAGE_LABELS,
	LanguageSetting,
	SUPPORTED_LOCALES,
	isLanguageSetting,
} from './locales/index';
// END FORK

// Plugin settings: weekStart (0 = Sunday, 1 = Monday) and interface language
export interface EasyTrackerPluginSettings {
	weekStart: 0 | 1;
	// FORK(tbspedia): interface language preference ('system' or supported locale)
	language: LanguageSetting;
	// END FORK
}

export const DEFAULT_SETTINGS: EasyTrackerPluginSettings = {
	weekStart: 1,
	// FORK(tbspedia): default to following Obsidian language
	language: 'system',
	// END FORK
};

export class EasyTrackerSettingTab extends PluginSettingTab {
	plugin: EasyTrackerPlugin;

	constructor(app: App, plugin: EasyTrackerPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		// FORK(tbspedia): add interface language selector
		new Setting(containerEl)
			.setName(this.plugin.t('setting.languageName'))
			.setDesc(this.plugin.t('setting.languageDescription'))
			.addDropdown(drop => {
				drop.addOption('system', this.plugin.t('setting.language.system'));
				for (const code of SUPPORTED_LOCALES) {
					drop.addOption(code, LANGUAGE_LABELS[code]);
				}
				drop.setValue(this.plugin.settings.language);
				drop.onChange(async (value) => {
					if (!isLanguageSetting(value)) return;
					this.plugin.settings.language = value;
					this.plugin.refreshLocale();
					await this.plugin.saveSettings();
					this.display();
				});
			});
		// END FORK

			new Setting(containerEl)
				.setName(this.plugin.t('setting.weekStartName'))
				.setDesc(this.plugin.t('setting.weekStartDescription'))
				.addDropdown(drop => {
					// 1 = Monday (default); 0 = Sunday
					drop.addOption('1', this.plugin.t('setting.weekStart.monday'));
					drop.addOption('0', this.plugin.t('setting.weekStart.sunday'));
					drop.setValue(String(this.plugin.settings.weekStart));
					drop.onChange(async (value) => {
						this.plugin.settings.weekStart = value === '0' ? 0 : 1;
						await this.plugin.saveSettings();
					});
				});
	}
}
