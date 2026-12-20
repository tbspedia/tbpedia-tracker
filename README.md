# True Buddha Pedia Tracker

![Easy Tracker Screenshot](./screenshots/easy-tracker-screenshot.jpeg)

English | [简体中文](./README.zh-CN.md) 

**True Buddha Pedia Tracker is an Obsidian plugin for ultra-simple goal and habit tracking in any note, on desktop and mobile.**

Track progress toward a single goal directly inside one file—just insert the ready-made tracker modules and log your daily effort with one click in reading mode, live preview, or source mode. No setup, no system building: add all you need with a single command.

## What It Does

- Instantly insert a set of tracker modules (overview, heatmap, buttons, goal card) into any note.
- Log your daily progress by clicking a button in **reading mode**, live preview, or source mode—your check-ins are saved in the note's YAML frontmatter.
- Review streaks, gaps, and annual progress in a glance.
- Customize modules: add, remove, or rearrange blocks as you like.
- Works on desktop (Windows, macOS, Linux) and mobile (iOS, Android), with touch tooltips on the heatmap.
- Automatically follows your Obsidian language across 14 languages (or lets you pick one in settings), and lets you choose the week start day.

## How To Use

1. Install and enable **True Buddha Pedia Tracker** in **Settings → Community plugins**.
2. Open any note you want to use for tracking.
3. Run the command palette and select `Insert check-in component` to add all modules at once.
4. Click a button each day (in reading mode or editing mode) to record your effort—no extra setup required.
5. Optionally, use commands to insert or remove individual modules.

## Modules

- **Daily overview** (`tbpedia-tracker-daily-overview`): Shows today's status, streak, and last missed day.
- **Year calendar heatmap** (`tbpedia-tracker-year-calendar-heatmap`): Visualizes your annual progress.
- **Check-in buttons** (`tbpedia-tracker-buttons`): One-click logging; labels and values are editable.
- **Goal card** (`tbpedia-tracker-my-goal`): Displays your motivational message.

All data is stored in your note's YAML frontmatter—easy to search, sync, or edit.

## Frontmatter Storage

Check-ins are stored in two parallel frontmatter fields:

```yaml
---
tbpedia-tracker-date:
  - 2026-12-01
  - 2026-12-02
tbpedia-tracker-value:
  - 1
  - 3
---
```

- `tbpedia-tracker-date`: list of check-in dates in `YYYY-MM-DD` format.
- `tbpedia-tracker-value`: list of integer check-in values paired by index with `tbpedia-tracker-date` (missing or invalid values default to `1`).
- Note: Legacy body-line check-ins (`* YYYY-MM-DD - N`) are no longer read or modified.

## Languages

True Buddha Pedia Tracker supports 14 languages:

`ja`, `en`, `fr`, `es`, `de`, `nl`, `sv`, `ko`, `zh-TW`, `zh-CN`, `vi`, `id`, `th`, `bo`

In **Settings → True Buddha Pedia Tracker → Interface language**, choose **Follow Obsidian language** (default) or select any supported language explicitly. Languages outside this list fall back to English (`en`).

Translations are community-reviewable; corrections and improvements are welcome via pull request.

## Fork

This project is a fork of [hunter-ji/obsidian-easy-tracker](https://github.com/hunter-ji/obsidian-easy-tracker) (MIT License) with frontmatter storage, reading-mode check-in, 14-language localization, mobile touch support, and `tbpedia-tracker-*` code block syntax (`easy-tracker-*` is no longer supported). See [UPSTREAM.md](./UPSTREAM.md) for the divergence ledger and sync process.

## Customization

- Edit button labels/values by changing the text inside the block.
- Move or remove modules as you wish.
- Choose **Interface language** and **Week start** in **Settings → True Buddha Pedia Tracker**.

No complex setup—just insert, click, and track.
