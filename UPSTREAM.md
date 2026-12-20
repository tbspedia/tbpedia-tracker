# Upstream Tracking Ledger

- **Upstream repository:** https://github.com/hunter-ji/obsidian-easy-tracker
- **License:** MIT (Copyright (c) 2026 Hunter Ji; fork additions Copyright (c) 2026 tbspedia)
- **Last merged upstream commit:** `cb60b5a` (`fix: version number error #9`, upstream `1.0.6`)

## Modified Upstream Files

| File | What we changed | Why | Markers | Merge note |
|---|---|---|---|---|
| `main.ts` | Replaced active-editor check-in with `checkIn(sourcePath, value)`, `getCheckIns`, `isCheckedInToday`, `hasNoteFile`; resolved 14 locales (with interface language setting override or Obsidian language fallback to English); guarded `getLanguage`; extracted `registerCommands()` to live-update localized command names; registered `MyGoalRenderChild`, `metadataCache.on('resolved')`, and extra heatmap languages; passed `ctx.sourcePath` to render children; normalized callout/blockquote prefixes (`> `) and cursor handling in insert commands. | Frontmatter storage, reading mode support, 14 languages with user selection, live command refresh, reliable callout insertion. | `// FORK(tbspedia)` | Keep our hooks; port upstream fixes in commands/settings cleanly. |
| `setting-tab.ts` | Added `language: LanguageSetting` (`'system'` or supported locale) to `EasyTrackerPluginSettings`/`DEFAULT_SETTINGS` and an **Interface language** dropdown that calls `refreshLocale()`, `saveSettings()`, and `display()`. | Allow users to follow Obsidian language or explicitly pick one of 14 languages with instant UI update. | `// FORK(tbspedia)` | Keep `language` setting and dropdown; adopt upstream settings cleanly. |
| `render-markdown-render-children.ts` | Accept `sourcePath`; read check-ins via `plugin.getCheckIns(this.sourcePath)`; refresh on `metadataCache.on('changed')`; track `renderedLocale` in `HeatmapRenderChild` so language changes trigger full re-render; added `MyGoalRenderChild` for live refresh; pass `pluralTranslator` to overview; call `plugin.checkIn`. | Reading mode, embeds, multi-pane, frontmatter refresh, live language switching across all 4 cards. | `// FORK(tbspedia)` | Keep `sourcePath`, `changed`, `renderedLocale`, and `MyGoalRenderChild`; adopt upstream UI improvements. |
| `daily-overview.ts` | Import `CheckIn` and `PluralTranslator`; format streak with `tPlural`. | Terminology alignment and pluralized streak counts. | `// FORK(tbspedia)` | Keep `CheckIn` and `tPlural`; merge upstream overview calculations. |
| `locales.ts` | Added `export` to `en` and `zhCN`. | Reuse upstream `en` and `zh-CN` dictionaries while keeping our `locales/` folder separate. | `// FORK(tbspedia)` | Take upstream's new keys/edits in `en` and `zhCN`, then add any new keys to all dictionaries in `locales/`. |
| `calendar-heatmap/index.js` | Replaced mouse-only `attachTooltip` with pointer-event tooltip (touch tap, viewport clamping, `textContent`, `ownerDocument`), set `aria-label` on day squares, and updated `scheduleTrimToFit` to run after DOM mount with non-destructive column toggling, pop-out-window safety, and `rAF`-debounced `ResizeObserver`. | Mobile touch support, accessibility, pop-out window safety, folded callout expansion without losing columns. | `// FORK(tbspedia)` | Keep our `attachTooltip`, `aria-label`, and non-destructive `scheduleTrimToFit`; take upstream rendering/color fixes. |
| `styles.css` | Renamed CSS classes/variables from `easy-tracker-*` to `tbpedia-tracker-*`; added mobile tooltip `max-width`, callout containment, and heatmap flex/grid sizing rules. | Consistent fork namespace, mobile tooltip safety, callout heatmap layout. | `/* FORK(tbspedia) */` | Keep `tbpedia-tracker-*` prefix and FORK block. |
| `obsidian-event.d.ts` | Renamed workspace events to `tbpedia-tracker:refresh` and `tbpedia-tracker-setting:refresh`. | Consistent fork event namespace. | `// FORK(tbspedia)` | Keep `tbpedia-tracker-*` event names. |
| `manifest.json` | Set `id` to `tbpedia-tracker`, `name` to `True Buddha Pedia Tracker`, `version` to `1.2.0`, `description`, `author` (`真佛百科`), `authorUrl`. | Distinct fork plugin identity and version. | Ledgered here | Always keep our `id`, `name`, `version`, `description`, `author`, `authorUrl`, `isDesktopOnly: false`. |
| `package.json` | Set `name` to `tbpedia-tracker`, `version` to `1.2.0`, updated `lint` script for ESLint 9. | Fork identity and working lint script. | Ledgered here | Take upstream dependency updates; keep our `name` and `version`. |
| `versions.json` | Mapped `"1.0.0": "1.8.0"`, `"1.1.0": "1.8.0"`, `"1.1.1": "1.8.0"`, `"1.1.2": "1.8.0"`, `"1.2.0": "1.8.0"`. | Map fork versions to minimum Obsidian version. | Ledgered here | Keep our version entries. |
| `tsconfig.json` | Added `"ES2018.Intl"` to `lib`. | Type `Intl.PluralRules` for pluralization. | Ledgered here | Keep `"ES2018.Intl"`. |
| `.eslintrc` | Added `no-restricted-imports` for Node built-ins and `electron`. | Prevent desktop-only imports from breaking mobile. | Ledgered here | Keep `no-restricted-imports`. |
| `LICENSE` | Added fork copyright line below Hunter Ji's copyright. | License attribution. | Ledgered here | Always keep Hunter Ji's copyright line. |
| `README.md`, `README.zh-CN.md` | Documented frontmatter storage, reading mode, 14 languages, interface language setting, desktop/mobile support, and Fork section. | Accurate fork documentation. | Ledgered here | Merge upstream docs selectively; keep Fork/Languages sections. |
| `.github/workflows/obsidian-release.yml` | Updated Node to 22 and `npm ci`. | Reliable CI release builds. | `# FORK(tbspedia)` | Keep our release workflow. |

## New Fork Files

| File | Replaces / Purpose |
|---|---|
| `check-in-types.ts` | `CheckIn` interface (replaces `Entry` usage). |
| `check-in-store.ts` | Frontmatter read/write (`tbpedia-tracker-date`, `tbpedia-tracker-value`). |
| `locales/index.ts`, `locales/en.ts`, `locales/zh-CN.ts`, `locales/zh-TW.ts`, `locales/ja.ts`, `locales/fr.ts`, `locales/es.ts`, `locales/de.ts`, `locales/nl.ts`, `locales/sv.ts`, `locales/ko.ts`, `locales/vi.ts`, `locales/id.ts`, `locales/th.ts`, `locales/bo.ts` | 14-language localization (follow Obsidian language or explicit setting override, English fallback) with `Intl.PluralRules` support. |
| `locales/heatmap-languages.ts` | Registers `nl`, `sv`, `vi`, `id`, `th` (Gregorian), and `bo` (Tibetan) on `CalendarHeatmap.languages`. |
| `spec.md` | Design specification for the fork. |
| `UPSTREAM.md` | This divergence ledger and sync guide. |
| `.github/workflows/upstream-watch.yml`, `mirror-update.yml`, `fork-guard.yml` | Automated upstream tracking and fork guardrails. |

## Intentionally Dropped Upstream Behaviors

- Legacy body-line check-ins (`* YYYY-MM-DD - N`) are no longer read or written; `utils.ts` is kept untouched to avoid merge conflicts until a future cleanup.
- Edit-mode-only check-in restriction (`notice.onlyCheckInInEditMode`) is removed; check-in works in reading mode, live preview, and source mode.

## Sync Procedure

1. `git fetch upstream --no-tags && git fetch upstream 'refs/tags/*:refs/tags/upstream/*'`
2. `git log main..upstream/main --oneline` (stop if empty).
3. `git checkout upstream-mirror && git merge --ff-only upstream/main && git push origin upstream-mirror`
4. `git diff <last-merged>..upstream-mirror --stat` and review commits against this ledger.
5. `git checkout -b sync/upstream-<version> main && git merge upstream-mirror`
6. Resolve conflicts using the merge notes above. Keep upstream code where possible; keep our hooks.
7. `npm ci && npm run build && npm run lint` and test affected features.
8. Update this ledger (last merged commit, rows, sync log) and open a PR to `main` (merge with a **merge commit**, never squash or rebase).

## Sync Log

| Date | Upstream range | Conflicts | Outcome |
|---|---|---|---|
| 2026-12-03 | Base `cb60b5a` (upstream `1.0.6`) | — | Initial fork setup |
