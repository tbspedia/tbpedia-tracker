/*
 * CalendarHeatmap
 * Lightweight calendar-style heatmap renderer with GitHub-like layout.
 * Supports multiple time windows (year, month, week, rolling range) and custom color scales.
 * Github: https://github.com/hunter-ji/calendar-heatmap
 * Author: Hunter Ji
 */

(function (globalFactory) {
    if (typeof module === 'object' && typeof module.exports === 'object') {
        module.exports = globalFactory();
    } else if (typeof define === 'function' && define.amd) {
        define(globalFactory);
    } else {
        const globalScope = typeof globalThis !== 'undefined' ? globalThis : window;
        globalScope.CalendarHeatmap = globalFactory();
    }
})(function calendarHeatmapFactory() {
    const DEFAULT_COLORS = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];
    const STYLE_ID = 'calendar-heatmap-style';

    const DEFAULT_OPTIONS = {
        view: 'year',
        year: new Date().getFullYear(),
        month: new Date().getMonth(),
        weekStart: 0, // 0 Sunday, 1 Monday
        recentDays: 7,
        squareSize: 14,
        squareGap: 2,
        colorScale: DEFAULT_COLORS,
        maxValue: null,
        legend: false,
        tooltip: true,
        locale: undefined,
        language: 'en'
    };

    const LANGUAGE_CONFIG = {
        en: {
            locale: 'en-US',
            legend: { less: 'Less', more: 'More' },
            weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
            tooltip: (value, date) => `${value} on ${date}`
        },
        'zh-cn': {
            locale: 'zh-CN',
            legend: { less: '较少', more: '较多' },
            weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
            tooltip: (value, date) => `${date}：${value}`
        },
        'zh-tw': {
            locale: 'zh-TW',
            legend: { less: '較少', more: '較多' },
            weekdays: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'],
            tooltip: (value, date) => `${date}：${value}`
        },
        ja: {
            locale: 'ja-JP',
            legend: { less: '少ない', more: '多い' },
            weekdays: ['日', '月', '火', '水', '木', '金', '土'],
            tooltip: (value, date) => `${date}：${value}`
        },
        fr: {
            locale: 'fr-FR',
            legend: { less: 'Moins', more: 'Plus' },
            weekdays: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
            tooltip: (value, date) => `${value} le ${date}`
        },
        de: {
            locale: 'de-DE',
            legend: { less: 'Weniger', more: 'Mehr' },
            weekdays: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
            tooltip: (value, date) => `${value} am ${date}`
        },
        ko: {
            locale: 'ko-KR',
            legend: { less: '적음', more: '많음' },
            weekdays: ['일', '월', '화', '수', '목', '금', '토'],
            tooltip: (value, date) => `${date} ${value}`
        },
        es: {
            locale: 'es-ES',
            legend: { less: 'Menos', more: 'Más' },
            weekdays: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
            tooltip: (value, date) => `${value} el ${date}`
        },
        it: {
            locale: 'it-IT',
            legend: { less: 'Meno', more: 'Più' },
            weekdays: ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'],
            tooltip: (value, date) => `${value} il ${date}`
        }
    };

    const LANGUAGE_ALIASES = {
        en: 'en',
        'en-us': 'en',
        'en-gb': 'en',
        english: 'en',
        zh: 'zh-cn',
        'zh-cn': 'zh-cn',
        'zh-hans': 'zh-cn',
        'zh-sg': 'zh-cn',
        'zh-tw': 'zh-tw',
        'zh-hant': 'zh-tw',
        'zh-hk': 'zh-tw',
        ja: 'ja',
        'ja-jp': 'ja',
        japanese: 'ja',
        fr: 'fr',
        'fr-fr': 'fr',
        french: 'fr',
        de: 'de',
        'de-de': 'de',
        german: 'de',
        ko: 'ko',
        'ko-kr': 'ko',
        korean: 'ko',
        es: 'es',
        'es-es': 'es',
        spanish: 'es',
        it: 'it',
        'it-it': 'it',
        italian: 'it'
    };

    function resolveLanguageConfig(language) {
        const key = String(language || 'en').toLowerCase();
        const matched = LANGUAGE_ALIASES[key] || key;
        return LANGUAGE_CONFIG[matched] || LANGUAGE_CONFIG.en;
    }

    function normalizeContainer(container) {
        if (!container) {
            throw new Error('CalendarHeatmap: container is required.');
        }
        if (typeof container === 'string') {
            const node = document.querySelector(container);
            if (!node) {
                throw new Error(`CalendarHeatmap: container selector "${container}" not found.`);
            }
            return node;
        }
        return container;
    }

    function dateKey(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    /**
     * Normalizes input data into a Map for fast lookup.
     * Expects an array of objects with `date` (or `day`, `dateString`) and `value` (or `count`).
     */
    function normalizeData(data) {
        // Collapse incoming records into a date -> value map for quicker lookup during rendering.
        const map = new Map();
        if (!Array.isArray(data)) {
            return map;
        }
        data.forEach((item) => {
            if (!item) return;
            const date = new Date(item.date || item.day || item.dateString);
            if (Number.isNaN(date.getTime())) return;
            const key = dateKey(date);
            const value = typeof item.value === 'number' ? item.value : Number(item.count);
            if (Number.isNaN(value)) return;
            map.set(key, value);
        });
        return map;
    }

    function addDays(base, amount) {
        const next = new Date(base);
        next.setDate(base.getDate() + amount);
        return next;
    }

    function startOfWeek(date, weekStart) {
        const current = new Date(date);
        const diff = (current.getDay() - weekStart + 7) % 7;
        current.setDate(current.getDate() - diff);
        current.setHours(0, 0, 0, 0);
        return current;
    }

    function endOfWeek(date, weekStart) {
        const start = startOfWeek(date, weekStart);
        return addDays(start, 6);
    }

    /**
     * Calculates the time range (start/end dates) based on the current view type.
     * Supports: 'year', 'month', 'week', and 'recent' (rolling days).
     */
    function generateRange(view, options) {
        const weekStart = options.weekStart % 7;
        let start;
        let end;

        if (view === 'year') {
            const year = Number(options.year);
            start = new Date(year, 0, 1);
            end = new Date(year, 11, 31);
        } else if (view === 'month') {
            const year = Number(options.year);
            const month = Number(options.month);
            start = new Date(year, month, 1);
            end = new Date(year, month + 1, 0);
        } else if (view === 'week') {
            const base = options.startDate ? new Date(options.startDate) : new Date();
            if (Number.isNaN(base.getTime())) {
                throw new Error('CalendarHeatmap: invalid startDate for week view.');
            }
            start = startOfWeek(base, weekStart);
            end = endOfWeek(base, weekStart);
        } else if (view === 'recent') {
            const days = Math.max(Number(options.recentDays) || 7, 1);
            end = new Date();
            end.setHours(0, 0, 0, 0);
            start = addDays(end, -days + 1);
        } else {
            throw new Error(`CalendarHeatmap: unsupported view "${view}".`);
        }

        // Expand range to full weeks for grid alignment.
        const alignedStart = startOfWeek(start, weekStart);
        const alignedEnd = endOfWeek(end, weekStart);

        const dates = [];
        let cursor = new Date(alignedStart);
        while (cursor <= alignedEnd) {
            dates.push(new Date(cursor));
            cursor = addDays(cursor, 1);
        }

        return { start, end, alignedStart, alignedEnd, dates };
    }

    /**
     * Determines the color level (0-4) for a given value relative to the maxValue.
     * Can handle custom color functions or arrays.
     */
    function computeColor(value, maxValue, colors) {
        const scale = Array.isArray(colors) && colors.length ? colors : DEFAULT_COLORS;
        if (typeof colors === 'function') {
            const result = colors(value, maxValue);
            if (typeof result === 'string') {
                return { color: result, level: value > 0 ? 1 : 0 };
            }
            if (result && typeof result === 'object') {
                const levelValue = Number(result.level);
                const safeLevel = Number.isFinite(levelValue) ? Math.max(0, Math.min(levelValue, scale.length - 1)) : value > 0 ? 1 : 0;
                return {
                    color: result.color || scale[safeLevel] || scale[0],
                    level: result.level != null ? safeLevel : value > 0 ? 1 : 0
                };
            }
        }
        if (!value || maxValue <= 0) {
            return { color: scale[0], level: 0 };
        }
        const levels = scale.length - 1;
        if (levels <= 0) {
            return { color: scale[0], level: value > 0 ? 1 : 0 };
        }
        const ratio = Math.min(value / maxValue, 1);
        const level = Math.max(1, Math.round(ratio * levels));
        return { color: scale[level], level };
    }

    function createLabels(options, languageConfig, locale) {
        if (typeof document === 'undefined') return null;
        const labels = document.createElement('div');
        labels.className = 'tbpedia-tracker-heatmap-labels';
        const customWeekdays = Array.isArray(languageConfig.weekdays) && languageConfig.weekdays.length === 7 ? languageConfig.weekdays : null;
        const formatter = customWeekdays ? null : new Intl.DateTimeFormat(locale, { weekday: 'short' });
        for (let i = 0; i < 7; i += 1) {
            const weekdayIndex = (i + options.weekStart) % 7;
            const text = customWeekdays ? customWeekdays[weekdayIndex] : formatter.format(new Date(2021, 7, weekdayIndex + 1));
            const label = document.createElement('span');
            label.textContent = text;
            labels.appendChild(label);
        }
        return labels;
    }

    /**
     * Creates the legend element showing the color scale.
     * Uses CSS class tbpedia-tracker-heatmap-swatch and data-level attributes to allow CSS styling.
     */
    function createLegend(colors, legendTexts) {
        if (typeof document === 'undefined') return null;
        const scale = Array.isArray(colors) && colors.length ? colors : DEFAULT_COLORS;
        const legend = document.createElement('div');
        legend.className = 'tbpedia-tracker-heatmap-legend';
        const captionLow = document.createElement('span');
        captionLow.textContent = legendTexts.less;
        legend.appendChild(captionLow);
        scale.forEach((color, index) => {
            const swatch = document.createElement('span');
            swatch.className = 'tbpedia-tracker-heatmap-swatch';
            swatch.dataset.level = String(index);
            legend.appendChild(swatch);
        });
        const captionHigh = document.createElement('span');
        captionHigh.textContent = legendTexts.more;
        legend.appendChild(captionHigh);
        return legend;
    }

    // FORK(tbspedia): touch/pointer support, viewport clamping, textContent, ownerDocument
    function attachTooltip(root, formatter) {
        const doc = root && root.ownerDocument ? root.ownerDocument : (typeof document !== 'undefined' ? document : null);
        if (!doc || !doc.body) return;
        const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);

        let tooltip = doc.createElement('div');
        tooltip.className = 'tbpedia-tracker-heatmap-tooltip';
        tooltip.style.display = 'none';
        doc.body.appendChild(tooltip);

        let hideTimer = null;

        const hideTooltip = () => {
            if (hideTimer) {
                clearTimeout(hideTimer);
                hideTimer = null;
            }
            if (tooltip) {
                tooltip.style.display = 'none';
            }
        };

        const positionTooltip = (anchorX, anchorY, above) => {
            if (!tooltip) return;
            const scrollX = win ? (win.scrollX || win.pageXOffset || 0) : 0;
            const scrollY = win ? (win.scrollY || win.pageYOffset || 0) : 0;
            const viewportWidth = doc.documentElement ? doc.documentElement.clientWidth : (win ? win.innerWidth : 0);
            const viewportHeight = doc.documentElement ? doc.documentElement.clientHeight : (win ? win.innerHeight : 0);

            tooltip.style.display = 'block';
            const rect = tooltip.getBoundingClientRect();
            const margin = 8;

            let left = above ? anchorX - rect.width / 2 : anchorX + 10;
            let top = above ? anchorY - rect.height - 10 : anchorY + 10;

            if (viewportWidth > 0) {
                const minLeft = scrollX + margin;
                const maxLeft = Math.max(minLeft, scrollX + viewportWidth - rect.width - margin);
                left = Math.min(Math.max(left, minLeft), maxLeft);
            }
            if (viewportHeight > 0) {
                const minTop = scrollY + margin;
                const maxTop = Math.max(minTop, scrollY + viewportHeight - rect.height - margin);
                if (above && top < minTop) {
                    top = anchorY + 14;
                }
                top = Math.min(Math.max(top, minTop), maxTop);
            }

            tooltip.style.left = `${left}px`;
            tooltip.style.top = `${top}px`;
        };

        const showForTarget = (target, anchorX, anchorY, above) => {
            if (!tooltip) return;
            tooltip.textContent = formatter(target.dataset);
            positionTooltip(anchorX, anchorY, above);
        };

        const handlePointerMove = (event) => {
            if (event.pointerType === 'touch') return;
            const target = event.target && event.target.closest ? event.target.closest('.tbpedia-tracker-heatmap-day') : null;
            if (!target || !root.contains(target)) {
                hideTooltip();
                return;
            }
            showForTarget(target, event.pageX, event.pageY, false);
        };

        const handlePointerLeave = (event) => {
            if (event.pointerType === 'touch') return;
            hideTooltip();
        };

        const handlePointerDown = (event) => {
            if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
            const target = event.target && event.target.closest ? event.target.closest('.tbpedia-tracker-heatmap-day') : null;
            if (!target || !root.contains(target)) {
                hideTooltip();
                return;
            }
            const rect = target.getBoundingClientRect();
            const scrollX = win ? (win.scrollX || win.pageXOffset || 0) : 0;
            const scrollY = win ? (win.scrollY || win.pageYOffset || 0) : 0;
            showForTarget(target, scrollX + rect.left + rect.width / 2, scrollY + rect.top, true);
            if (hideTimer) clearTimeout(hideTimer);
            hideTimer = setTimeout(hideTooltip, 3000);
        };

        const handleDocumentPointerDown = (event) => {
            if (!root.contains(event.target)) {
                hideTooltip();
            }
        };

        const handleScroll = () => {
            hideTooltip();
        };

        root.addEventListener('pointermove', handlePointerMove);
        root.addEventListener('pointerleave', handlePointerLeave);
        root.addEventListener('pointerdown', handlePointerDown);
        doc.addEventListener('pointerdown', handleDocumentPointerDown);
        if (win) {
            win.addEventListener('scroll', handleScroll, { passive: true, capture: true });
        }

        return () => {
            if (hideTimer) {
                clearTimeout(hideTimer);
                hideTimer = null;
            }
            root.removeEventListener('pointermove', handlePointerMove);
            root.removeEventListener('pointerleave', handlePointerLeave);
            root.removeEventListener('pointerdown', handlePointerDown);
            doc.removeEventListener('pointerdown', handleDocumentPointerDown);
            if (win) {
                win.removeEventListener('scroll', handleScroll, { capture: true });
            }
            if (tooltip && tooltip.parentNode) {
                tooltip.parentNode.removeChild(tooltip);
            }
            tooltip = null;
        };
    }
    // END FORK

    class CalendarHeatmap {
        constructor(container, data = [], options = {}) {
            if (typeof document === 'undefined') {
                throw new Error('CalendarHeatmap: browser environment required.');
            }
            this.container = normalizeContainer(container);
            this.options = Object.assign({}, DEFAULT_OPTIONS, options);
            this.data = normalizeData(data);
            this.tooltipDisposer = null;
            // FORK(tbspedia): track ResizeObserver disposer for callout expand/resize
            this.trimDisposer = null;
            // END FORK
            this.render();
        }

        setOptions(options = {}) {
            this.options = Object.assign({}, this.options, options);
            this.render();
        }

        setData(data = []) {
            this.data = normalizeData(data);
            this.render();
        }

        replaceData(data = []) {
            this.setData(data);
        }

        render() {
            const { dates, start, end } = generateRange(this.options.view, this.options);
            const languageConfig = resolveLanguageConfig(this.options.language || this.options.locale);
            const locale = this.options.locale || languageConfig.locale || undefined;
            let dateFormatter;
            try {
                dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
            } catch (error) {
                dateFormatter = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' });
            }
            const values = Array.from(this.data.values());
            const maxValue = this.options.maxValue != null ? this.options.maxValue : values.reduce((acc, value) => Math.max(acc, value), 0);

            const root = document.createElement('div');
            root.className = 'tbpedia-tracker-heatmap-root';

            // Inject custom colors as CSS variables to override defaults in styles.css
            if (Array.isArray(this.options.colorScale)) {
                this.options.colorScale.forEach((color, index) => {
                    root.style.setProperty(`--tbpedia-tracker-heatmap-color-level-${index}`, color);
                });
            }
            root.style.setProperty('--tbpedia-tracker-heatmap-size', `${this.options.squareSize}px`);
            root.style.setProperty('--tbpedia-tracker-heatmap-gap', `${this.options.squareGap}px`);

            const gridWrapper = document.createElement('div');
            gridWrapper.style.display = 'flex';

            const labels = createLabels(this.options, languageConfig, locale);
            if (labels) {
                gridWrapper.appendChild(labels);
            }

            const grid = document.createElement('div');
            grid.className = 'tbpedia-tracker-heatmap-grid';

            // Track week columns for grouping.
            let currentWeek = [];
            let currentWeekNumber = null;
            const isYearView = this.options.view === 'year';

            const today = new Date();
            const weekStart = this.options.weekStart % 7;

            // Iterate over every day in the range to build the grid cells
            for (let index = 0; index < dates.length; index += 1) {
                const dayDate = dates[index];
                const key = dateKey(dayDate);
                if (isYearView && key > dateKey(today)) {
                    break;
                }

                const weekNumber = Math.floor(index / 7);
                if (currentWeekNumber !== weekNumber) {
                    if (currentWeek.length) {
                        grid.appendChild(buildWeekColumn(currentWeek));
                        currentWeek = [];
                    }
                    currentWeekNumber = weekNumber;
                }

                const value = this.data.get(key) || 0;
                const { color, level } = computeColor(value, maxValue, this.options.colorScale);
                const weekdayIndex = (dayDate.getDay() - weekStart + 7) % 7;

                const dayNode = document.createElement('div');
                dayNode.className = 'tbpedia-tracker-heatmap-day';
                dayNode.dataset.level = String(level);
                dayNode.dataset.value = String(value);
                dayNode.dataset.date = key;
                dayNode.dataset.rangeStart = dateKey(start);
                dayNode.dataset.rangeEnd = dateKey(end);
                dayNode.title = '';
                dayNode.style.gridRowStart = String(weekdayIndex + 1);

                currentWeek.push(dayNode);
            };

            if (currentWeek.length) {
                grid.appendChild(buildWeekColumn(currentWeek));
            }

            gridWrapper.appendChild(grid);
            root.appendChild(gridWrapper);
            // FORK(tbspedia): dispose previous resize observer before re-rendering
            if (this.trimDisposer) {
                this.trimDisposer();
                this.trimDisposer = null;
            }
            // END FORK

            if (this.options.legend) {
                const legendTexts = Object.assign({}, LANGUAGE_CONFIG.en.legend, languageConfig.legend);
                const legend = createLegend(this.options.colorScale, legendTexts);
                if (legend) {
                    root.appendChild(legend);
                }
            }

            this.container.innerHTML = '';
            this.container.appendChild(root);

            // FORK(tbspedia): measure and observe after mounting root into DOM
            if (this.options.view === 'year') {
                this.trimDisposer = scheduleTrimToFit(this.container, grid, labels, this.options);
            }
            // END FORK

            if (this.tooltipDisposer) {
                this.tooltipDisposer();
                this.tooltipDisposer = null;
            }
            if (this.options.tooltip) {
                const tooltipFormatter = (dataset) => {
                    const value = Number(dataset.value) || 0;
                    const parsed = new Date(dataset.date);
                    const dateLabel = Number.isNaN(parsed.getTime()) ? dataset.date : dateFormatter.format(parsed);
                    return languageConfig.tooltip ? languageConfig.tooltip(value, dateLabel) : LANGUAGE_CONFIG.en.tooltip(value, dateLabel);
                };
                // FORK(tbspedia): set aria-label on each day square for accessibility
                const dayNodes = root.querySelectorAll('.tbpedia-tracker-heatmap-day');
                dayNodes.forEach((node) => {
                    node.setAttribute('aria-label', tooltipFormatter(node.dataset));
                });
                // END FORK
                this.tooltipDisposer = attachTooltip(root, tooltipFormatter);
            }
        }

        destroy() {
            // FORK(tbspedia): clean up resize observer on destroy
            if (this.trimDisposer) {
                this.trimDisposer();
                this.trimDisposer = null;
            }
            // END FORK
            if (this.tooltipDisposer) {
                this.tooltipDisposer();
                this.tooltipDisposer = null;
            }
            this.container.innerHTML = '';
        }
    }

    function buildWeekColumn(days) {
        const column = document.createElement('div');
        column.className = 'tbpedia-tracker-heatmap-week';
        days.forEach((day) => {
            column.appendChild(day);
        });
        return column;
    }

    // FORK(tbspedia): support folded callouts/containers via non-destructive rAF-debounced ResizeObserver
    function scheduleTrimToFit(container, grid, labels, options = {}) {
        const doc = (container && container.ownerDocument) || (typeof document !== 'undefined' ? document : null);
        const win = (doc && doc.defaultView) || (typeof window !== 'undefined' ? window : null);
        if (!win) return null;

        const allColumns = Array.from(grid.children);
        if (allColumns.length === 0) return null;

        let disposed = false;
        let rafId = null;
        let observer = null;
        let lastHideCount = -1;

        const executeTrim = () => {
            const availableWidth = container.clientWidth || container.getBoundingClientRect().width || 0;
            if (!availableWidth) return;

            const lastColumn = allColumns[allColumns.length - 1];
            if (lastColumn.style.display === 'none') {
                lastColumn.style.display = '';
            }
            const colWidth = lastColumn.getBoundingClientRect().width;
            if (!colWidth) return;

            const computedGridStyle = typeof win.getComputedStyle === 'function' ? win.getComputedStyle(grid) : null;
            const parsedGap = computedGridStyle ? parseFloat(computedGridStyle.columnGap) : NaN;
            const gap = Number.isFinite(parsedGap)
                ? parsedGap
                : (typeof options.squareGap === 'number' && Number.isFinite(options.squareGap) ? options.squareGap : 2);

            let reservedWidth = 40;
            if (labels) {
                const labelsWidth = labels.getBoundingClientRect().width;
                if (labelsWidth > 0) {
                    const computedLabelsStyle = typeof win.getComputedStyle === 'function' ? win.getComputedStyle(labels) : null;
                    const marginRight = computedLabelsStyle ? (parseFloat(computedLabelsStyle.marginRight) || 0) : 0;
                    reservedWidth = Math.ceil(labelsWidth + marginRight);
                }
            }

            const step = colWidth + gap;
            if (step <= 0) return;

            const gridBudget = availableWidth - reservedWidth;
            const maxVisible = gridBudget <= colWidth
                ? 1
                : Math.min(allColumns.length, Math.floor((gridBudget + gap) / step));
            const hideCount = Math.max(0, allColumns.length - maxVisible);

            if (hideCount === lastHideCount) return;
            lastHideCount = hideCount;

            for (let i = 0; i < allColumns.length; i += 1) {
                allColumns[i].style.display = i < hideCount ? 'none' : '';
            }
        };

        const scheduleTrim = () => {
            if (disposed) return;
            if (typeof win.requestAnimationFrame === 'function') {
                if (rafId !== null && typeof win.cancelAnimationFrame === 'function') {
                    win.cancelAnimationFrame(rafId);
                }
                rafId = win.requestAnimationFrame(() => {
                    rafId = null;
                    if (!disposed) executeTrim();
                });
            } else {
                executeTrim();
            }
        };

        executeTrim();
        scheduleTrim();

        if (typeof win.ResizeObserver === 'function') {
            observer = new win.ResizeObserver(() => {
                scheduleTrim();
            });
            observer.observe(container);
        }

        return () => {
            disposed = true;
            if (rafId !== null && typeof win.cancelAnimationFrame === 'function') {
                win.cancelAnimationFrame(rafId);
                rafId = null;
            }
            if (observer) {
                observer.disconnect();
                observer = null;
            }
        };
    }
    // END FORK

    CalendarHeatmap.defaults = Object.assign({}, DEFAULT_OPTIONS);
    CalendarHeatmap.languages = LANGUAGE_CONFIG;

    return CalendarHeatmap;
});
