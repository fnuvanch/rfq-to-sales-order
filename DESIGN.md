---
name: SA-101 Quote to Order
description: Industrial sales desk for RFQ ingest, scrap-aware pricing, quote approval, and PO match.
colors:
  canvas: "#f4f1ec"
  surface: "#ffffff"
  raised: "#f7f4ef"
  rail: "#fbfaf7"
  ink: "#1c1917"
  secondary: "#44403c"
  muted: "#78716c"
  line: "rgba(28, 25, 23, 0.10)"
  accent: "#c45c26"
  accent-hover: "#a34a1c"
  accent-soft: "#f8ede4"
  accent-ink: "#7a3410"
  ok: "#166534"
  ok-soft: "#dcfce7"
  warn: "#92400e"
  warn-soft: "#fef3c7"
  danger: "#b42318"
  danger-soft: "#fee4e2"
typography:
  display:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "32px"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  body:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.12em"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
rounded:
  control: "10px"
  card: "14px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "40px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "20px"
---

# Design System: SA-101 Quote to Order

This file records the incumbent SA-101 desk. Suite siblings that informed it:

- `/Users/ddalal/Desktop/projects/modules/qa-102-quality-command-center/ANTIGRAVITY_DESIGN.md`
- `/Users/ddalal/Desktop/projects/modules/qa-102-quality-command-center/DESIGN.md`
- `/Users/ddalal/Desktop/projects/modules/en-101-engineering-knowledge-rag/DESIGN.md`
- QA-101 industrial tokens in `qa-101-drawing-to-control-plan/frontend/src/index.css`

SA-101 has no DESIGN.md of its own until this record. Prefer this file for SA-101 work. Do not copy QA-102 white-label presets or EN-101 Zone C onto this desk.

## Overview

**Creative North Star: "The Estimating Desk"**

The sales desk is a light industrial workspace. Warm canvas, white panels, hairline borders, copper accent, serif titles, and mono figures. A reviewer scans queues, prices a line, and converts a PO. Decoration that does not help that job stays out.

The look matches QA-101: canvas `#f4f1ec`, copper `#c45c26`, IBM Plex Sans, Source Serif 4, IBM Plex Mono. It does not use QA-102 slate SaaS tokens or a dark navy rail.

**Key Characteristics:**

- Warm paper canvas and white panels with 1px hairlines
- One copper primary action per task
- Tables for queues, not KPI tile grids
- Mono tabular figures for money, quantity, and part numbers
- Micro uppercase labels for provenance and section hints

## Colors

Warm neutrals with a single copper accent and semantic status tints.

### Primary

- **Copper** (`#c45c26`): Primary buttons, active nav, file-picker action, text links on hover.
- **Copper hover** (`#a34a1c`): Primary button hover.
- **Copper soft** (`#f8ede4`): Avatar fill, selection, nav hover wash.
- **Copper ink** (`#7a3410`): Initials on copper soft.

### Neutral

- **Canvas** (`#f4f1ec`): App background.
- **Surface** (`#ffffff`): Panels, login card, mobile header.
- **Raised** (`#f7f4ef`): Table headers, ghost hover.
- **Rail** (`#fbfaf7`): Sidebar and login brand column.
- **Ink** (`#1c1917`): Titles and primary cells.
- **Secondary** (`#44403c`): Supporting copy.
- **Muted** (`#78716c`): Hints, placeholders, micro labels.
- **Line** (`rgba(28, 25, 23, 0.10)`): Hairline borders.

### Semantic

- **Ok** (`#166534` on `#dcfce7`): Quoted, approved, ordered, matched, released.
- **Warn** (`#92400e` on `#fef3c7`): Draft quotes, high-risk parts, aliases.
- **Danger** (`#b42318` on `#fee4e2`): Exceptions, mismatch, errors.

### Named Rules

**The One Copper Rule.** Use copper for the current primary action, the active nav item, and focus. Do not paint secondary actions copper.

**The Status Tint Rule.** Status lives in a pill. Do not color whole table rows except hover.

## Typography

**Display Font:** Source Serif 4, Georgia, serif
**Body Font:** IBM Plex Sans, Segoe UI, sans-serif
**Label/Mono Font:** IBM Plex Mono for part numbers, money, and counts

### Hierarchy

- **Display** (500, 32px, 1.15, -0.02em): Page titles.
- **Title** (500, 16px): Panel section heads.
- **Body** (400, 14px, 1.4): Tables, forms, descriptions.
- **Label** (600, 11px, 0.12em, uppercase): Section hints and metric names.
- **Mono** (400, 14px, tabular-nums): Currency, quantities, part numbers, counts.

## Layout

Desktop: 260px left rail, main canvas with max width 1280px, 24 to 32px page padding.

Below `lg`: sticky 56px header and a slide-down nav. No persistent rail.

Queues are tables inside panels. Forms sit in a panel above the register. Quote lines stack as panels, one part per panel.

Phone tables keep columns and scroll horizontally. Do not drop match detail or exception reason to fit 390px.

Spacing rhythm: 8 / 16 / 24. Section heads have more space above the title than the table has below the head.

## Elevation & Depth

Flat. Panels use a 1px line and a 1px shadow (`0 1px 2px rgba(28, 25, 23, 0.05)`). No colored glow, no glass.

**Shadow Vocabulary**

- **raise** (`0 1px 2px rgba(28, 25, 23, 0.05)`): Panels and login card only.

## Shapes

Controls use 10px radius. Panels use 14px radius. Status pills are fully rounded. Borders are hairline, never a one-sided accent bar.

## Components

### Buttons

Primary: copper fill, white label, 40px height, 10px radius. Hover copper-hover. Disabled: line fill, muted label.

Secondary: white fill, hairline border, ink label. Hover raised.

Ghost: no fill, secondary label. Hover raised.

One primary button per form or page header action group.

### Inputs

40px height, 10px radius, hairline border, surface fill. File fields show Choose file plus the selected name. Selects match input height.

### Panels

White surface, 14px radius, hairline, raise shadow. Section head with title and optional micro hint, then content. Empty states teach the next sample file to upload.

### Navigation

Rail items: 40px height, 10px radius. Active: copper fill, white label. Inactive: secondary label, copper-soft hover.

### Badges

Rounded pills, 12px label. Tones: ok, warn, danger, neutral.

### Tables

Header row on raised, 12px uppercase muted labels. Body 14px. Horizontal scroll wrapper on every queue table. Min width keeps columns readable on a phone.

### PDF preview

Quote detail can open the branded PDF in-page. Preview is an iframe of the same PDF the export downloads. Close returns to the line breakdown.

## Do's and Don'ts

### Do:

- **Do** keep canvas `#f4f1ec`, surface `#ffffff`, copper `#c45c26`, and the three type families.
- **Do** put queue counts in tables with a link into the queue.
- **Do** show scrap rate, NCR count, and risk reason on the quote line.
- **Do** require a manager click to approve a draft.
- **Do** send PO mismatches to the exception queue and let a reviewer close a reviewed row.
- **Do** give parsed RFQs a Draft quote action when ingest did not open a quote.
- **Do** count Approved quotes as status `approved` only. Ordered quotes belong with sales orders.
- **Do** keep table columns on a phone and scroll horizontally.
- **Do** preview the quote PDF in the desk before download.

### Don't:

- **Don't** restore the dark navy rail or five equal KPI tiles.
- **Don't** add purple gradients, glass, sparkles, or nested cards.
- **Don't** copy QA-102 white-label tenant switching onto this module.
- **Don't** auto-approve a quote or auto-close an exception.
- **Don't** hide match detail on mobile by dropping columns.
- **Don't** use display serif on buttons, table headers, or form labels.
