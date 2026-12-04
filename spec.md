# Design spec: store check-ins in frontmatter, support reading mode

Status: draft for review. No code has been changed yet.

## 1. Goals

1. Store check-ins in the note's YAML frontmatter instead of body lines.
   - Check-in dates go in the field `tbpedia-tracker-date`.
   - Check-in values go in the parallel field `tbpedia-tracker-value`.
2. Dates use the format `YYYY-MM-DD`.
3. Check-in works in **reading mode**, live preview and source mode.
4. Only one module knows about frontmatter. Every other module talks about **check-in dates** and **check-in values**.
5. The interface follows the **Obsidian language** automatically and supports 13 languages: `ja`, `en`, `fr`, `es`, `de`, `nl`, `sv`, `ko`, `zh-TW`, `zh-CN`, `vi`, `id`, `th` (see 6).
6. The plugin works on **desktop and mobile** (iOS and Android), with no desktop-only APIs (see 7).
7. The fork stays easy to update from the upstream project, without losing our changes (see 12).

### Non-goals
- No change to code block names (`easy-tracker-buttons`, `easy-tracker-year-calendar-heatmap`, `easy-tracker-daily-overview`, `easy-tracker-my-goal`). Existing notes keep working.
- No change to the heatmap library in `calendar-heatmap/`, except adding language entries for the new languages (see 6.7) and touch support for the tooltip (see 7.2).
- No language picker and no new settings. The language always follows Obsidian.
- Translations are not reviewed by native speakers (see 6.9).
- **No migration.** Legacy body lines (`* YYYY-MM-DD - N`) are no longer read or modified. Notes that use them show no check-ins until the user adds the frontmatter fields.
- No network access, and no files read or written outside the note.

## 2. Current behavior (summary)

- A check-in is a body line `* YYYY-MM-DD - N`, parsed by `parseEntry` in `utils.ts`.
- Rendering code reads the **active view's editor text** through `plugin.getActiveContent()`.
- `insertEntry` in `main.ts` writes through `view.editor.replaceRange`. It refuses unless `view.getMode() === 'source'`, which is why reading mode is blocked.

## 3. Data model

### 3.1 Frontmatter

```yaml
---
tbpedia-tracker-date:
  - 2026-12-01
  - 2026-12-02
  - 2026-12-03
tbpedia-tracker-value:
  - 1
  - 3
  - 2
---
```

- Both fields are YAML lists, paired **by index**: the i-th value belongs to the i-th date.
- Dates are `YYYY-MM-DD` (local calendar date). Values are integers.
- New check-ins are appended to the end of both lists, so the lists stay in chronological order when written by the plugin.

### 3.2 Read rules (tolerant)

Applied by the store when it reads a note:

| Situation | Behavior |
|---|---|
| Field missing or empty | No check-ins |
| `tbpedia-tracker-date` is a single string | Treated as a list of one |
| Date is not a valid `YYYY-MM-DD` calendar date (for example `2026-13-40`) | That pair is skipped |
| Date is a `Date` object (YAML parsed it) | Converted to local `YYYY-MM-DD` |
| `tbpedia-tracker-value` missing, shorter than dates, or an item is not a number | That check-in gets the default value `1` |
| `tbpedia-tracker-value` longer than dates | Extra values ignored |
| Numeric string such as `"3"` | Accepted as a number |
| Same date appears twice | First occurrence wins, later ones are dropped |

Pairing happens **before** de-duplication so that a duplicate date does not shift the values.

### 3.3 Write rules

- Dates are written as plain `YYYY-MM-DD` strings. On read, the store accepts them whether or not the YAML serializer quotes them.
- One write updates both fields in a single call, so the lists cannot drift apart because of this plugin.
- If the lists already differ in length, the write first normalizes them to the same length: values are padded with `1` or truncated to match the dates. The new pair is then appended.
- Writing never touches other frontmatter keys or the note body.

## 4. Architecture

### 4.1 Terminology

| Old | New |
|---|---|
| `Entry` (`entry-types.ts`) | `CheckIn { date: Date; value: number }` (`check-in-types.ts`) |
| `parseEntries`, `hasTodayEntry`, `insertTodayEntry` | `readCheckIns`, `hasCheckInOn`, `addCheckIn` |
| `getActiveContent()` | `getCheckIns(sourcePath)` |
| `isTodayCheckedIn()` | `isCheckedInToday(sourcePath)` |

Modules outside the store never mention "frontmatter", the field names, or YAML. They use "check-in date" and "check-in value".

### 4.2 Modules

```
main.ts                          lifecycle, commands, event registration only
check-in-types.ts                CheckIn type (replaces entry-types.ts)
check-in-store.ts                NEW. The only module that knows the field names
utils.ts                         formatDate, parseDate (legacy line parsing and insertion removed)
daily-overview.ts                consumes CheckIn[] (type rename only)
render-markdown-render-children.ts  reads by sourcePath instead of the active view
locales/                         NEW folder replacing locales.ts: one dictionary per language (see 6)
```

`AGENTS.md` suggests a `src/` layout. This change does not move existing files. It can be a separate refactor.

### 4.3 `check-in-store.ts` API

```ts
const DATE_FIELD = 'tbpedia-tracker-date';
const VALUE_FIELD = 'tbpedia-tracker-value';
const DEFAULT_VALUE = 1;

// Read (uses the metadata cache, synchronous)
function readCheckIns(app: App, file: TFile): CheckIn[];
function hasCheckInOn(checkIns: CheckIn[], day: Date): boolean;

// Write (uses processFrontMatter, atomic, works in every view mode)
function addCheckIn(app: App, file: TFile, day: Date, value: number):
    Promise<'added' | 'already-checked-in'>;
```

`addCheckIn` does the duplicate check **inside** the `processFrontMatter` callback. This makes the check race-free even if two clicks, or two devices through sync, arrive close together.

### 4.4 Resolving the note

All render children (heatmap, buttons, daily overview) resolve their note from `ctx.sourcePath` with `app.vault.getFileByPath(sourcePath)`. They no longer depend on the focused view. This fixes:
- Reading mode, where there may be no active editor.
- Embedded notes and hover previews.
- The same note open in two panes.

If `sourcePath` does not resolve to a file (for example a canvas card), the blocks render an empty state and the buttons are disabled.

### 4.5 Refresh

- Each render child registers `metadataCache.on('changed', (file) => ...)` with `registerEvent`. It re-renders only when `file.path === sourcePath`.
- `metadataCache.on('resolved')` triggers one refresh, to cover a cold start before the cache is indexed.
- The existing `easy-tracker:refresh` event stays for locale changes only.
- `insertEntry` no longer calls `triggerRefresh()` itself. The `changed` event does it after the write lands, which avoids reading stale cache data.

## 5. Check-in flow

1. The user clicks a button in the `easy-tracker-buttons` block. This works in reading mode.
2. `main.ts` applies the 1-second per-file throttle, then calls `addCheckIn(app, file, today, value)`.
3. Inside `processFrontMatter`:
   1. Normalize both lists to equal length.
   2. If today's date exists, return `already-checked-in` and make no change.
   3. Append today's date and the value.
4. The result maps to a notice: `already-checked-in` shows the existing "already checked in" notice.
5. The metadata cache fires `changed`, and the blocks refresh.

Button values keep their current rules: `Label | N` uses N, and a missing or invalid N uses the 1-based button position.

The "only check in in edit mode" restriction is removed.

## 6. Localization (follow the Obsidian language)

### 6.1 Current state (from the code study)

- [locales.ts](locales.ts) holds one English dictionary (about 41 keys) and a `zh-CN` dictionary. `LocaleCode` is `'en' | 'zh-CN'`.
- `createTranslator(locale)` returns `t(key, vars)`. It falls back to English for a missing key and replaces `{{name}}` placeholders.
- `main.ts` calls Obsidian's `getLanguage()` in `refreshLocale()`. `normalizeLocaleCode` maps **every** `zh*` code to `zh-CN` and everything else to `en`, so Traditional Chinese users get Simplified Chinese. Other languages get English.
- `LanguageSetting` (`'system' | LocaleCode`) and `resolveLocale` exist but nothing uses them. There is no language picker in the settings tab.
- The heatmap in `calendar-heatmap/index.js` has its own small language table (`LANGUAGE_CONFIG`: en, zh-CN, zh-TW, ja, fr, de, ko, es, it). The plugin passes it `language: plugin.locale`. Unknown languages fall back to English weekday names and the English tooltip.
- `streakValue` is `'{{count}} days'`, which produces "1 days".
- Code block names, frontmatter field names and the `YYYY-MM-DD` format are not localized.

### 6.2 Goal

The interface follows the Obsidian language automatically. There is no plugin language setting. Supported languages:

`ja`, `en`, `fr`, `es`, `de`, `nl`, `sv`, `ko`, `zh-TW`, `zh-CN`, `vi`, `id`, `th`

```ts
export type LocaleCode =
  'ja' | 'en' | 'fr' | 'es' | 'de' | 'nl' | 'sv' | 'ko' | 'zh-TW' | 'zh-CN' | 'vi' | 'id' | 'th';
```

### 6.3 Locale resolution

`getLanguage()` is available from Obsidian 1.8.0, which is the current `minAppVersion`, so no version bump is needed for it.

`resolveLocale(obsidianLanguage?: string): LocaleCode`, in `locales/index.ts`:

1. Lowercase the value and replace `_` with `-`.
2. Chinese:
   - `zh-tw`, `zh-hk`, `zh-mo`, `zh-hant` map to `zh-TW`.
   - `zh`, `zh-cn`, `zh-sg`, `zh-hans` and any other `zh-*` map to `zh-CN`.
3. Legacy code `in` maps to `id`.
4. Otherwise take the part before the first `-` (for example `fr-CA` gives `fr`). If it is one of the 13 supported codes, use it.
5. Anything else (including `undefined`) resolves to `en`.

Obsidian reads its language setting at startup and asks for a restart when it changes. The locale is therefore resolved once in `onload` and needs no live-switch listener. `refreshLocale()` stays for the initial setup.

Remove the unused `LanguageSetting` type and the old `resolveLocale(preference, ...)`.

### 6.4 File layout

Split the single file into a folder, as `AGENTS.md` recommends for large files:

```
locales/
  index.ts      LocaleCode, LocaleKey, resolveLocale, createTranslator, DICTIONARIES
  en.ts         source of truth. Defines LocaleKey
  ja.ts  fr.ts  es.ts  de.ts  nl.ts  sv.ts  ko.ts
  zh-TW.ts  zh-CN.ts  vi.ts  id.ts  th.ts
```

- Each non-English file exports `const xx: Record<LocaleKey, string>`. TypeScript then **fails the build if a key is missing or misspelled** in any language.
- `DICTIONARIES: Record<LocaleCode, Record<LocaleKey, string>>` is exhaustive, so adding a language without a dictionary is also a compile error.
- All dictionaries are bundled into `main.js` by esbuild. Thirteen small string tables add only a few KB, so lazy loading is not needed.
- Existing imports of `./locales` keep working because `locales/index.ts` re-exports the same names.
- `createTranslator` keeps its behavior: fall back to `en` for a missing key, and replace `{{name}}` placeholders.

### 6.5 Translation keys

Keep the existing keys, with these changes caused by this spec:

| Change | Keys |
|---|---|
| Remove (no longer reachable) | `notice.onlyCheckInInEditMode`, `notice.editorUnavailable`, `notice.noActiveMarkdownView` |
| Add | `notice.checkInFailed` (frontmatter could not be written), `notice.noteUnavailable` (block is not in a note file) |
| Split for plural | `overview.streakValue` becomes `overview.streakValue.one` and `overview.streakValue.other` |

Rules for every language:
- Sentence case where the language has case, per `AGENTS.md`.
- Keep the `{{count}}` placeholder unchanged. Keep emoji.
- The same check-in terms are used everywhere in a language ("check in", "streak", "missed", "gap"). Settle the terms per language before translating the rest.
- Strings are short, with no jargon. The UI never shows the frontmatter field names.

### 6.6 Plurals

`t` gets plural support for count-based strings:

- Add `tPlural(baseKey, count)`. It uses `new Intl.PluralRules(locale).select(count)` to get `one` or `other`, then looks up `${baseKey}.${category}`, falling back to `${baseKey}.other`.
- Only the streak string needs it now.
- Languages without plural forms (`ja`, `ko`, `zh-*`, `vi`, `id`, `th`) have identical `.one` and `.other` text. Their dictionaries must still define both keys, so the type check passes.
- This also fixes the English "1 days" bug.

### 6.7 Heatmap language

The plugin keeps passing `language: plugin.locale` to the heatmap. The heatmap table has no entries for `nl`, `sv`, `vi`, `id` and `th`, so those would fall back to English weekdays and the English tooltip.

A minimal change to `calendar-heatmap/index.js` fixes this. This is the only edit to that file:

- Add `LANGUAGE_CONFIG` entries for `nl` (`nl-NL`), `sv` (`sv-SE`), `vi` (`vi-VN`), `id` (`id-ID`) and `th` (`th-TH-u-ca-gregory`), each with `legend` and a tooltip `` `${date}: ${value}` ``. Weekday names come from `Intl.DateTimeFormat`, which the heatmap already uses when no `weekdays` list is given.
- Add the matching `LANGUAGE_ALIASES` entries.
- For Thai, force the Gregorian calendar with the `-u-ca-gregory` extension. Without it, `th-TH` shows Buddhist-era years (for example 2569) in tooltips, which does not match the `YYYY-MM-DD` data.
- Update the `languages` typings in `index.d.ts` only if the type changes.
- The existing entries for `ja`, `fr`, `de`, `ko`, `es`, `zh-CN` and `zh-TW` are reused. `zh-TW` now works because `LocaleCode` carries `zh-TW` through to it.

The heatmap legend is currently disabled (`legend: false`), so legend strings only matter if that changes.

### 6.8 Other localized text

- Default button labels inserted by the commands (`snippet.*`) are written into the note in the current language. This is the existing behavior and stays.
- Command names use `this.t(...)` at registration time. That works because the locale is fixed for the session.
- Dates in tooltips use the locale from the heatmap table. The check-in date stored in the note is always `YYYY-MM-DD`.
- The README gains a "Languages" section listing the 13 supported languages. `README.zh-CN.md` gets the same section.

### 6.9 Translation quality

- Translations are drafted during implementation. They are machine-quality and are **not** reviewed by native speakers.
- The `en.ts` file is the single source of truth. New strings are added there first, and the compiler then lists every dictionary that needs the key.
- The README states that translations are community-reviewable, and corrections are welcome by pull request.

## 7. Platform support (desktop and mobile)

`manifest.json` already has `"isDesktopOnly": false`, and it stays that way. This section lists what the code audit found and what must change so the plugin works on Windows, macOS, Linux, iOS and Android.

### 7.1 Audit results

| Area | Finding | Action |
|---|---|---|
| Node and Electron APIs | None used in the plugin code (`fs`, `path`, `os`, `electron`, `process`). | Keep it that way. Add a lint guard (7.4). |
| Bundle | esbuild marks `electron` and Node built-ins as external. An accidental `import 'fs'` would compile, then crash on mobile at load. | Lint guard (7.4). |
| Obsidian APIs | `getLanguage()` needs 1.8.0. `processFrontMatter`, `getFileByPath` and `metadataCache` events are available on mobile. `minAppVersion` is 1.8.0. | No change. |
| Heatmap tooltip | Uses only `mousemove` and `mouseleave`, so **touch devices never see it**. It sets `innerHTML`, appends to `document.body` and can overflow the screen edge. | Fix (7.2). |
| Buttons | `min-height: 44px`, a one-column layout under 480px, and `:active` styles. | Already touch-friendly. Keep. |
| Layout | The heatmap drops weeks until it fits the available width. Cards and the overview have narrow-screen styles. | Verify on a phone width (7.5). |
| Hover-only UI | Only the button hover color. `:active` covers touch. | No change. |
| `Intl.PluralRules` (new, from 6.6) | Needs the ES2018 Intl typings, and the runtime supports it on current iOS, Android and desktop. | Add `ES2018.Intl` to `lib` in `tsconfig.json`. |
| Clipboard, file dialogs, shell, window APIs | Not used. | Do not add them. |

### 7.2 Heatmap tooltip on touch

Edit `attachTooltip` in `calendar-heatmap/index.js` (this adds to the small heatmap change in 6.7):

- Use **pointer events** (`pointermove`, `pointerleave`, `pointerdown`) instead of mouse events.
- Mouse pointers keep the current hover tooltip.
- Touch and pen pointers: tapping a square shows its tooltip. Tapping elsewhere, scrolling, or waiting about 3 seconds hides it.
- Position the tooltip inside the viewport. Place it above the tapped square and clamp it to the screen edges, so it does not overflow the right edge or sit under the finger.
- Replace `innerHTML` with `textContent`. The text is plain, and this avoids HTML injection concerns.
- Set `aria-label` on each day square with the same text as the tooltip, for screen readers.
- Create the tooltip with the container's `ownerDocument`, not the global `document`, so it works in pop-out windows. Remove it in the disposer, which already runs on unload.
- Keep `touch-action` unchanged so the page still scrolls normally.

### 7.3 Behavior rules for mobile

- Check-in works from the buttons in reading mode and in the editor, with no keyboard or hover needed (this is the same code path as desktop, see 5).
- The 1-second throttle also protects against accidental double taps.
- All writes go through Obsidian's `processFrontMatter`. After Obsidian Sync or another sync tool updates the file, the `metadataCache` `changed` event refreshes the blocks, so synced check-ins appear without reopening the note.
- Do not hold large structures in memory. The check-in lists are small, and nothing is cached outside the metadata cache.
- No work in `onload` besides loading settings, resolving the locale and registering handlers. Startup stays light on phones.
- Commands use stable IDs. They are reachable from the mobile command palette and toolbar.

### 7.4 Guard rails in the build

- In `.eslintrc`, add `no-restricted-imports` for `fs`, `path`, `os`, `child_process`, `crypto` (Node's), `electron` and `node:*`. The lint step fails if one is imported. This keeps desktop-only code out.
- Keep `isDesktopOnly: false` in `manifest.json`. If a desktop-only feature is ever needed, it must be behind `Platform.isDesktop` and must not be required for the core feature.
- `npm run build` and `npm run lint` must pass.
- The existing build target (`es2018`) is kept. Do not use newer syntax that older mobile WebViews cannot parse.

### 7.5 Platform test matrix

| Platform | How to test |
|---|---|
| Desktop (macOS, Windows, Linux) | Install in a test vault. Run the full test plan in 10. |
| Mobile emulation on desktop | Run `app.emulateMobile(true)` in the developer console, or use the narrow-window layout. Check layout, buttons and the tap tooltip. Turn it off with `app.emulateMobile(false)`. |
| iOS | Copy `main.js`, `manifest.json` and `styles.css` into the vault's `.obsidian/plugins/tbpedia-tracker/` folder through sync. Test check-in in reading mode, the tap tooltip, and a language other than English. |
| Android | Same as iOS. |

Mobile checks:
1. The plugin loads with no console errors (no missing Node module).
2. Check-in from reading mode works, and the cards refresh.
3. A tap on a heatmap square shows a tooltip fully on screen, and it hides when tapping elsewhere.
4. At phone width, nothing overflows horizontally. The heatmap fits or scrolls cleanly.
5. A check-in made on desktop and synced shows up on the phone without reopening the note.
6. Dark and light themes both look right.

## 8. Docs and release

- Update `README.md` and `README.zh-CN.md`: new format, field names, reading-mode support, and a note that the old body-line format is no longer read, and a "Languages" section.
- This changes the storage format, so bump the version to `1.1.0` in `manifest.json` and `versions.json`.
- `minAppVersion`: `processFrontMatter` and `getFileByPath` need a recent Obsidian version. Verify the current value in `manifest.json` against the APIs used.
- State in both READMEs that the plugin works on desktop and mobile.
- Keep `isDesktopOnly: false`.
- No new dependencies, and no network use.

## 9. Edge cases and risks

| Case | Handling |
|---|---|
| Metadata cache not ready at startup | Empty render, then refresh on `resolved` and `changed` |
| Note has no frontmatter | `processFrontMatter` creates it |
| Invalid YAML in frontmatter | `processFrontMatter` fails. Show a notice and change nothing |
| Midnight rollover while a note is open | "Today" is computed at click time |
| Value list edited by hand and out of sync | Tolerant read rules in 3.2 and normalization on write |
| Sync conflict adds the same date on two devices | The duplicate is dropped on read |
| Mobile | Uses only Obsidian APIs, so no Node APIs. Enforced by a lint rule (7.4) |
| Tap on a heatmap square on a touch screen | Tap shows a tooltip kept inside the screen (7.2) |
| Note is edited by sync while open | The `changed` event refreshes the blocks |
| Properties UI shows the lists as text lists | Expected. The value list holds numbers in YAML |
| Obsidian language is not supported (for example `pt-BR`) | Falls back to English |
| Missing key in a dictionary | Compile error, plus English fallback at runtime |

## 10. Test plan

There is no test framework in the repo, so verification is manual plus `npm run build` and `npm run lint`.

Pure functions (read rules, normalization, de-duplication) are kept free of Obsidian imports so they can be unit-tested later.

Manual checks in a test vault:
1. A new note with buttons: check in from reading mode. Both fields are created, and the heatmap and overview update.
2. Check in again the same day: the notice is shown and nothing is written.
3. Edit the frontmatter by hand (add a date, remove a value): the display follows the read rules.
4. Embed the note in another note: blocks show that note's data.
5. Switch between reading, live preview and source mode: no behavior change.
6. Open a note that only has legacy body lines: it shows an empty state and the lines are left untouched.
7. Reload the plugin: no duplicate listeners.
8. Run the mobile checks in 7.5 on iOS and Android, or with `app.emulateMobile(true)` at minimum.
9. For each of the 13 languages, set the Obsidian language, restart, and check: settings tab, command names, the three cards, notices, heatmap weekday labels and tooltip. Check that no English or raw key shows.
10. Check `zh-TW` shows Traditional Chinese, and `zh` shows Simplified Chinese.
11. Check streak values of 0, 1 and 2 in English and French (plural forms), and `th` tooltips show Gregorian years.
12. Check an unsupported language such as `pt-BR` falls back to English.

## 11. Implementation order

0. Fork setup (see 12.11): upstream remote, `upstream-mirror`, `UPSTREAM.md`, plugin id `tbpedia-tracker`, markers, guard workflow. Do this **before** any code change.
1. `check-in-types.ts` and `check-in-store.ts` (read and write).
2. Switch render children and `main.ts` to the store, with `sourcePath` and event refresh.
3. Remove the edit-mode restriction.
4. Remove unused strings. Legacy parsing stays in place but unused (see 12.4), and is removed only in a final cleanup.
5. Add the `locales/` folder for the 11 new languages and the new `resolveLocale`, keeping upstream's `locales.ts` for `en` and `zh-CN` (see 12.4). Add `tPlural` and the streak keys.
6. Add the 12 other dictionaries, then the heatmap language entries.
7. Platform changes: pointer-event tooltip in the heatmap, `ES2018.Intl` in `tsconfig.json`, and the lint guard against Node imports.
8. README (including "Languages" and platform note), version bump, build and lint.

## 12. Fork maintenance (tracking hunter-ji/obsidian-easy-tracker)

> Where this section conflicts with sections 4 to 7 on **how** to change an upstream file (moving, deleting or splitting it), this section wins. The behavior described elsewhere stays the same.

This repository is a private-direction fork. We do **not** contribute changes back. We do want to pull in upstream fixes and features without losing our changes and without painful conflicts.

### 12.1 Current state

- `origin` is `tbspedia/tbpedia-tracker`. There is **no `upstream` remote** yet.
- The full upstream history is present (57 commits), so Git can compute a common ancestor and merge normally.
- `main` still matches upstream, apart from our open PR #1 (`.agents/environment.json`).
- Upstream's `manifest.json` has `version` 1.0.6, while `package.json` says 1.0.1 and `versions.json` only lists `1.0.0`. Upstream's version files are inconsistent, so we cannot rely on them.
- Upstream's release workflow (`.github/workflows/obsidian-release.yml`) and `.github/copilot-instructions.md` exist and would run on our fork.
- The license is MIT (c) Hunter Ji. It must stay in the repository.

### 12.2 Principles

1. **Merge, don't rebase.** Keep history linear to upstream with periodic merge commits. Our commits are never rewritten, so shared branches stay stable and `git rerere` can remember conflict resolutions.
2. **Add, don't edit.** New behavior goes in new files. Upstream files get only small, well-marked hooks.
3. **Keep a ledger.** Every upstream file we touch is listed in one document, with the reason. Conflicts then have a known owner and a known answer.
4. **Track upstream explicitly.** An unmodified mirror branch always equals upstream, so "what changed upstream" is one diff.
5. **Update on a schedule, in small steps.** Merge each upstream release soon after it appears. Several small merges are easier than one large one.

### 12.3 Remotes and branches

```
upstream   https://github.com/hunter-ji/obsidian-easy-tracker.git   (fetch only)
origin     https://github.com/tbspedia/tbpedia-tracker.git
```

- `upstream` is configured with push disabled: `git remote set-url --push upstream no_push`.
- Run `git config rerere.enabled true` so repeated conflict resolutions are reused.

| Branch | Purpose | Rules |
|---|---|---|
| `upstream-mirror` | Exact copy of `upstream/main`. | Fast-forward only. Never commit to it. Never merge ours into it. |
| `main` | Our released product. | Protected. Receives merges from `sync/*` branches and from feature PRs. |
| `sync/upstream-<version>` | One upstream update, with conflict resolution. | Created from `main`, merged into `main` by PR. |
| `feature/*` | Our features (frontmatter, localization, platform). | Based on `main`. |

Upstream tags are fetched under a prefix so that they do not clash with our release tags: `git fetch upstream 'refs/tags/*:refs/tags/upstream/*'`. Our own release tags keep the format required by `AGENTS.md` (the exact `manifest.json` version, no leading `v`).

### 12.4 Code layout to minimize conflicts

The enhancements in sections 3 to 7 would touch most upstream files. We reduce that by putting our logic in new files and keeping upstream files nearly intact.

**New files (ours, never conflict):** `check-in-store.ts`, `check-in-types.ts`, the `locales/` folder (see below), `spec.md`, `UPSTREAM.md`, `.agents/`, our workflows.

**Upstream files we must change, and how:**

| File | Our change | Conflict risk | Strategy |
|---|---|---|---|
| `utils.ts` | Legacy line parsing and insertion removed. | High (upstream may fix parsing here). | Keep the legacy functions in place but unused, and put the replacements in `check-in-store.ts`. Delete them only in a final cleanup change. Then upstream edits to them merge cleanly. |
| `main.ts` | `insertEntry`, `isTodayCheckedIn`, `getActiveContent`. | High. | Keep upstream methods as they are. Change each body to a single call into our module, for example `return addCheckIn(...)`. Mark each hook with `// FORK:`. |
| `render-markdown-render-children.ts` | Data source and refresh. | Medium. | Replace only the lines that read data (`parseEntries(this.plugin.getActiveContent())`) with a call to a thin adapter. |
| `locales.ts` | One file becomes a folder (see 6.4). | High if upstream adds strings. | **Keep upstream's `locales.ts` as is** and let it own `en` and `zh-CN`. Our `locales/` folder holds the 11 added languages and the resolver. Our code imports from `locales/index.ts`, which merges upstream's dictionaries with ours. A new upstream key still shows up as a compile error in our language files. |
| `calendar-heatmap/index.js` | Language entries and touch tooltip. | Medium. | Keep edits small and marked. Put the new language data in our own file (`locales/heatmap-languages.ts`) and register it through the existing `CalendarHeatmap.languages` static. Only the tooltip needs an in-file edit. |
| `styles.css` | Tooltip and touch tweaks. | Low. | Put new rules in a clearly marked block at the end of the file. |
| `manifest.json`, `package.json`, `versions.json`, `README*.md`, `.eslintrc`, `tsconfig.json` | Identity, version, docs, lint and typings. | Medium. | See 12.6 and 12.7. |

**Marker convention.** Every edit inside an upstream file is surrounded by comments:

```ts
// FORK(tbspedia): reason. Upstream behavior replaced by ...
...
// END FORK
```

One command (`rg "FORK\("`) then lists every divergence. CI fails if a change to an upstream file has no marker and is not listed in the ledger.

### 12.5 The divergence ledger: `UPSTREAM.md`

A single file at the repository root. Contents:

1. Upstream URL, the license note, and the **last merged upstream commit and version**.
2. A table of every upstream file we changed: file, what we changed, why, hook markers, and a **merge note** that says how to resolve a conflict in that file (for example "take upstream's new strings, then add the keys to each language file").
3. A table of our new files and which upstream feature they replace.
4. A list of upstream behaviors we intentionally dropped (for example the body-line format).
5. The sync procedure from 12.8 and a log of past syncs (date, upstream range, conflicts, outcome).

A PR that edits an upstream file must also edit `UPSTREAM.md`, and review checks it.

### 12.6 Identity and versioning

- **Plugin ID. Decided: `tbpedia-tracker`.** Background: the `id` in `manifest.json` is `easy-tracker` upstream. Keeping it would have stopped both builds being installed together and shared one `data.json`. Changing it makes ours a different plugin in Obsidian, so both can be installed and their settings stay separate. The `AGENTS.md` rule says never change an `id` after release, so `tbpedia-tracker` is now fixed from our first release. The folder name, the release assets and the `.obsidian/plugins/<id>/` path follow it. Code block names (`easy-tracker-*`) stay unchanged, per the non-goals.
- **Version scheme.** Our version is independent: `1.x.y` for us. Record the base upstream version in `UPSTREAM.md` and in release notes ("based on upstream 1.0.6"). The `manifest.json` version is the source of truth for us, and `versions.json` gets a correct entry for every release.
- **License.** Keep the MIT text and Hunter Ji's copyright line. Add our own copyright line below it. Mention the original project in the README.
- **README.** Add a short "Fork" section that links to the upstream project and lists what we changed.

### 12.7 Handling upstream metadata files

- `manifest.json`: our merges always keep our `id`, `name`, `author`, `authorUrl`, `version` and `description`. Mark the lines as ours in `UPSTREAM.md`. A `.gitattributes` entry cannot merge individual lines, so we instead protect it with a CI check (12.9) that fails if the `id` is not ours.
- `package.json`: take upstream dependency updates (`esbuild`, `typescript`, `obsidian`), keep our name and version. Run `npm install` and commit the lockfile in the sync PR.
- `.github/workflows/obsidian-release.yml`: review upstream changes, then keep our own release workflow. It must build from our tag, upload `main.js`, `manifest.json` and `styles.css`, and never publish to upstream.
- `.github/copilot-instructions.md`: take upstream's version unless we replace it. `AGENTS.md` is ours.

### 12.8 Sync procedure

Run for each new upstream release, or at least monthly:

1. `git fetch upstream --tags` and check `git log main..upstream/main --oneline`. If it is empty, stop.
2. Update the mirror: `git checkout upstream-mirror && git merge --ff-only upstream/main`, then push it.
3. Review what changed: `git diff <last-merged>..upstream-mirror --stat`, and read the commits. Cross-check against the ledger to see which of our files are affected.
4. `git checkout -b sync/upstream-<version> main`, then `git merge upstream-mirror`.
5. Resolve conflicts using the merge notes in `UPSTREAM.md`. Prefer keeping upstream's code and moving our change into a hook or a new file. Never silently drop an upstream fix.
6. Run `npm ci && npm run build && npm run lint`. Also run the manual test plan in 10 for the affected areas. Pay attention to new upstream strings: the compiler lists the languages that miss them.
7. Update `UPSTREAM.md` (last merged commit, ledger rows, sync log).
8. Open a PR to `main`, merge with a merge commit (not squash), so Git remembers that upstream commits are already included, then release.

Rules:
- Use a **merge commit**, never squash or rebase, for sync PRs. A squash hides upstream ancestry and the next sync would re-conflict.
- Never commit to `upstream-mirror`.
- If a sync is too large, merge upstream tag by tag, starting with the oldest.

### 12.9 Automation (GitHub Actions in our repo)

1. **Upstream watch** (scheduled weekly, and manual): fetch upstream, and if `main..upstream/main` is not empty, open or update one issue titled "Upstream update available" with the commit list and the files that also appear in our ledger. It makes no changes to code and needs no secrets beyond the default token.
2. **Mirror update** (scheduled): fast-forward `upstream-mirror` to `upstream/main`. It fails loudly if it is not a fast-forward, since that means upstream rewrote history.
3. **Fork guard** (on every PR):
   - Fails if `manifest.json` `id` is not ours.
   - Fails if a changed upstream file has no `// FORK(` marker and is not listed in `UPSTREAM.md` (the list of upstream files is taken from `upstream-mirror`'s tree).
   - Fails if the Node-import lint rule (7.4) is violated.
   - Runs build and lint.
4. **Release** (on a tag equal to the `manifest.json` version): build and attach the three assets.

These workflows only read from the public upstream and never push there.

### 12.10 Risks and mitigations

| Risk | Mitigation |
|---|---|
| Upstream rewrites parsing or storage, and the semantics clash with ours | The ledger lists the storage change as a deliberate divergence. We review such commits by hand and port the intent, not the code. |
| Upstream renames or moves files (for example into `src/`) | Git rename detection usually follows the file into our hooks. If not, the ledger gives the list of files to re-hook. Then move our hooks, not upstream's files. |
| Upstream adds a language that we also added | The merge notes say to keep upstream's text for languages upstream owns (`en`, `zh-CN`, and any it adds) and keep ours for the rest, and then re-review the wording. |
| Upstream force-pushes or deletes history | The mirror update fails (12.9). We keep our last good mirror and the `upstream/*` tags. |
| Unmarked edits accumulate over time | The fork guard in CI. |
| Silent behavior changes after a merge | The manual test plan in 10 is rerun for the affected areas, and the build is the gate for string keys and types. |
| Upstream license change | We keep the MIT version already included. Check the license in every sync review. |

### 12.11 One-time setup tasks (added to the implementation order)

1. Add the `upstream` remote (push disabled), create and push `upstream-mirror`, fetch tags under `upstream/*`, and enable `rerere`.
2. Set the plugin `id` to `tbpedia-tracker` (decided, see 12.6) in `manifest.json`, and set `package.json` `name` to match. The plugin folder is `<Vault>/.obsidian/plugins/tbpedia-tracker/`. Code block names stay `easy-tracker-*`. Set the display `name` to `Tbpedia Tracker` (decided).
3. Add `UPSTREAM.md` with the base commit (`cb60b5a`, upstream 1.0.6), the ledger, and the merge notes.
4. Add the `// FORK(` marker convention and apply it as the enhancements are implemented.
5. Add the README "Fork" section and the license line.
6. Add the workflows in 12.9, and protect `main` and `upstream-mirror` with branch rules.

