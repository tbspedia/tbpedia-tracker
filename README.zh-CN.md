# True Buddha Pedia Tracker

![Easy Tracker截图](./screenshots/easy-tracker-screenshot-zh-cn.jpeg)

[English](./README.md) | 简体中文

**True Buddha Pedia Tracker 是一个 Obsidian 插件，让你在单个笔记中极简追踪目标或习惯，支持桌面端与移动端，在阅读模式与编辑模式下均可一键打卡。**

只需插入预设模块，即可在任意笔记中开始记录进展。无需搭建体系，所有功能一条命令即可集成，支持自由增删模块。

## 功能简介

- 一键插入打卡模块（概览、热力图、按钮组、目标卡片），直接开始追踪。
- 在**阅读模式**、实时预览或源码模式下点击按钮即可记录进展，所有数据以 YAML Frontmatter 形式保存。
- 概览、热力图、连续天数等信息一目了然。
- 支持自定义模块：可随意增删、移动各个区块。
- 支持桌面端（Windows、macOS、Linux）与移动端（iOS、Android），热力图支持触控点击提示。
- 支持跟随 Obsidian 界面语言或手动选择语言（支持 14 种语言），周起始日可选。

## 使用方法

1. 在 **设置 → 社区插件** 启用 **True Buddha Pedia Tracker**。
2. 打开你想追踪目标的笔记。
3. 通过命令面板选择 `插入打卡组件`，一键插入所有模块。
4. 每天在阅读模式或编辑模式下点击按钮完成打卡，无需额外设置。
5. 也可按需插入或删除单个模块。

## 主要模块

- **每日概览**（`tbpedia-tracker-daily-overview`）：显示今日状态、连续天数、最近缺席。
- **年度热力图**（`tbpedia-tracker-year-calendar-heatmap`）：可视化全年进展。
- **打卡按钮组**（`tbpedia-tracker-buttons`）：一键记录，标签和数值可编辑。
- **目标卡片**（`tbpedia-tracker-my-goal`）：展示你的激励语。

所有数据均保存在笔记的 YAML Frontmatter 中，便于搜索、同步和编辑。

## Frontmatter 存储格式

打卡记录存储在两个并行的 Frontmatter 字段中：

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

- `tbpedia-tracker-date`：打卡日期列表，格式为 `YYYY-MM-DD`。
- `tbpedia-tracker-value`：整数打卡数值列表，按索引与 `tbpedia-tracker-date` 一一对应（缺失或无效数值默认取 `1`）。
- 注意：旧版正文行格式（`* YYYY-MM-DD - N`）不再读取或修改。

## 支持语言

True Buddha Pedia Tracker 支持以下 14 种语言：

`ja`、`en`、`fr`、`es`、`de`、`nl`、`sv`、`ko`、`zh-TW`、`zh-CN`、`vi`、`id`、`th`、`bo`

可在 **设置 → True Buddha Pedia Tracker → 界面语言** 中选择 **跟随 Obsidian 语言**（默认）或手动指定以上任意语言；超出该列表的语言默认回退为英文（`en`）。

界面翻译欢迎社区审校与提交 Pull Request 改进。

## 分支说明

本项目基于 [hunter-ji/obsidian-easy-tracker](https://github.com/hunter-ji/obsidian-easy-tracker)（MIT 协议）进行分支增强，新增了 Frontmatter 存储、阅读模式打卡、14 种语言本地化、移动端触控支持，并将代码块语法统一为 `tbpedia-tracker-*`（不再兼容 `easy-tracker-*`）。差异清单与上游同步流程请参阅 [UPSTREAM.md](./UPSTREAM.md)。

## 个性化

- 编辑按钮块内容即可自定义标签和数值。
- 模块可自由移动、增删。
- 在 **设置 → True Buddha Pedia Tracker** 中切换界面语言与周起始日。

无需复杂设置，插入即用，轻松追踪你的目标。
