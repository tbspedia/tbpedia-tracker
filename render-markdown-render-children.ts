import { MarkdownRenderChild, ButtonComponent } from "obsidian";
import type EasyTrackerPlugin from "./main";
import CalendarHeatmap, { CalendarHeatmapOptions } from './calendar-heatmap/index.js';
// FORK(tbspedia): remove legacy parseEntries import; use check-ins by sourcePath
import { computeDailyOverview, buildDailyOverview } from './daily-overview';
// END FORK

export class HeatmapRenderChild extends MarkdownRenderChild {
    plugin: EasyTrackerPlugin;
    source: string;
    // FORK(tbspedia): track sourcePath instead of reading active view
    sourcePath: string;
    // END FORK
    heatmap: CalendarHeatmap | null = null;
    // FORK(tbspedia): track rendered locale so language changes re-render labels/titles/tooltips
    renderedLocale: string | null = null;
    // END FORK
    container: HTMLElement;

    // FORK(tbspedia): accept sourcePath
    constructor(plugin: EasyTrackerPlugin, containerEl: HTMLElement, source: string, sourcePath: string) {
        super(containerEl);
        this.plugin = plugin;
        this.source = source;
        this.sourcePath = sourcePath;
        this.container = containerEl;
    }
    // END FORK

    onload() {
        this.display();

        // only need to update on data refresh
        this.registerEvent(this.plugin.app.workspace.on('tbpedia-tracker:refresh', this.update.bind(this)));

        // FORK(tbspedia): refresh when this note's metadata cache updates
        this.registerEvent(this.plugin.app.metadataCache.on('changed', (file) => {
            if (file.path === this.sourcePath) {
                this.update();
            }
        }));
        // END FORK

        // If the week start setting changes, need to re-render
        this.registerEvent(this.plugin.app.workspace.on('tbpedia-tracker-setting:refresh', this.display.bind(this)));
    }

    onunload() {
        if (this.heatmap) {
            this.heatmap.destroy();
            this.heatmap = null;
        }
    }

    display() {
        this.container.empty();
        // FORK(tbspedia): read check-ins by sourcePath and track locale
        const data = this.plugin.getCheckIns(this.sourcePath);
        this.renderedLocale = this.plugin.locale;
        // END FORK
        const options = this.parseHeatmapOptions(this.source);
        
        const cardTitle = this.container.createDiv({ cls: 'tbpedia-tracker-card' });
        cardTitle.createEl('div', { cls: 'tbpedia-tracker-card-title', text: this.plugin.t('card.activityHistoryTitle') });
        const heatmapElement = cardTitle.createDiv({ cls: 'tbpedia-tracker-year-calendar-heatmap' });

        this.onunload()
        this.heatmap = new CalendarHeatmap(heatmapElement, data, {
            weekStart: this.plugin.settings.weekStart,
            view: "year",
            year: new Date().getFullYear(),
            legend: false,
            language: this.plugin.locale,
            ...options,
        });
    }

    update() {
        // FORK(tbspedia): re-render fully when locale changes
        if (this.heatmap && this.renderedLocale === this.plugin.locale) {
            const data = this.plugin.getCheckIns(this.sourcePath);
            this.heatmap.replaceData(data);
        } else {
            this.display();
        }
        // END FORK
    }

    private parseHeatmapOptions(source: string): Partial<CalendarHeatmapOptions> {
        try {
            return source.trim() ? JSON.parse(source) : {};
        } catch {
            console.warn('calendar-heatmap: unable to parse options JSON, using defaults');
            return {};
        }
    }
}

export class DailyOverviewRenderChild extends MarkdownRenderChild {
    plugin: EasyTrackerPlugin;
    // FORK(tbspedia): track sourcePath
    sourcePath: string;
    // END FORK
    container: HTMLElement;

    // FORK(tbspedia): accept sourcePath
    constructor(plugin: EasyTrackerPlugin, containerEl: HTMLElement, sourcePath: string) {
        super(containerEl);
        this.plugin = plugin;
        this.sourcePath = sourcePath;
        this.container = containerEl;
    }
    // END FORK

    onload() {
        this.display();
        this.registerEvent(this.plugin.app.workspace.on('tbpedia-tracker:refresh', this.display.bind(this)));
        // FORK(tbspedia): refresh when this note's metadata cache updates
        this.registerEvent(this.plugin.app.metadataCache.on('changed', (file) => {
            if (file.path === this.sourcePath) {
                this.display();
            }
        }));
        // END FORK
    }

    display() {
        this.container.empty();
        // FORK(tbspedia): read check-ins by sourcePath and pass plural translator
        const entries = this.plugin.getCheckIns(this.sourcePath);
        const overview = computeDailyOverview(entries);
        buildDailyOverview(this.container, overview, this.plugin.translator, this.plugin.pluralTranslator);
        // END FORK
    }
}

export class ButtonsRenderChild extends MarkdownRenderChild {
    plugin: EasyTrackerPlugin;
    source: string;
    // FORK(tbspedia): track sourcePath
    sourcePath: string;
    // END FORK
    container: HTMLElement;

    // FORK(tbspedia): accept sourcePath
    constructor(plugin: EasyTrackerPlugin, containerEl: HTMLElement, source: string, sourcePath: string) {
        super(containerEl);
        this.plugin = plugin;
        this.source = source;
        this.sourcePath = sourcePath;
        this.container = containerEl;
    }
    // END FORK

    onload() {
        this.display();
        this.registerEvent(this.plugin.app.workspace.on('tbpedia-tracker:refresh', this.display.bind(this)));
        // FORK(tbspedia): refresh when this note's metadata cache updates
        this.registerEvent(this.plugin.app.metadataCache.on('changed', (file) => {
            if (file.path === this.sourcePath) {
                this.display();
            }
        }));
        // END FORK
    }

    display() {
        this.container.empty();
        const container = this.container.createDiv({ cls: "tbpedia-tracker-card" });
        container.setAttr('id', 'tbpedia-tracker-buttons');
        container.createEl('div', { cls: 'tbpedia-tracker-card-title', text: this.plugin.t('card.buttonsTitle') });

        // FORK(tbspedia): handle missing file or already checked in by sourcePath
        const noteAvailable = this.plugin.hasNoteFile(this.sourcePath);
        if (!noteAvailable) {
            container.createEl('div', { cls: 'tbpedia-tracker-card-message', text: this.plugin.t('notice.noteUnavailable') });
            return;
        }

        if (this.plugin.isCheckedInToday(this.sourcePath)) {
            container.createEl('div', { cls: 'tbpedia-tracker-card-message', text: this.plugin.t('card.checkInCongrats') });
            return;
        }
        // END FORK

        const wrap = container.createDiv({ cls: "tbpedia-tracker-button-group" });
        const lines = this.source.split("\n").map(s => s.trim()).filter(Boolean);

        for (const [index, line] of lines.entries()) {
            const [text, val] = line.split('|').map(s => s.trim());
            const btn = new ButtonComponent(wrap);
            btn.buttonEl.addClass("btn");
            btn.setButtonText(text || this.plugin.t('card.defaultButton'));
            btn.onClick(() => {
                const n = Number(val);
                const valueToInsert = Number.isFinite(n) ? n : index + 1; 
                // FORK(tbspedia): check in for this sourcePath (works in reading mode)
                void this.plugin.checkIn(this.sourcePath, valueToInsert);
                // END FORK
            });
        }
    }
}

// FORK(tbspedia): render goal card via MarkdownRenderChild so language changes refresh it live
export class MyGoalRenderChild extends MarkdownRenderChild {
    plugin: EasyTrackerPlugin;
    source: string;
    container: HTMLElement;

    constructor(plugin: EasyTrackerPlugin, containerEl: HTMLElement, source: string) {
        super(containerEl);
        this.plugin = plugin;
        this.source = source;
        this.container = containerEl;
    }

    onload() {
        this.display();
        this.registerEvent(this.plugin.app.workspace.on('tbpedia-tracker:refresh', this.display.bind(this)));
        this.registerEvent(this.plugin.app.workspace.on('tbpedia-tracker-setting:refresh', this.display.bind(this)));
    }

    display() {
        this.container.empty();
        const container = this.container.createDiv({ cls: 'tbpedia-tracker-card' });
        container.setAttr('id', 'tbpedia-tracker-my-goal');
        container.createEl('div', { cls: 'tbpedia-tracker-card-title', text: this.plugin.t('card.goalTitle') });
        container.createEl('div', {
            cls: 'tbpedia-tracker-my-goal',
            text: this.source.trim() || this.plugin.t('card.goalPlaceholder'),
        });
    }
}
// END FORK
