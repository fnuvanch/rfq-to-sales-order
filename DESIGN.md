---
name: RFQ-to-Sales-Order
description: FDE Suite 3-Zone Light-Mode SaaS commercial desk for RFQ ingest, scrap-aware pricing, quote approval, and 3-way PO match.
colors:
  canvas: "#F8F9FB"
  surface: "#FFFFFF"
  elevated: "#F3F4F6"
  border-subtle: "#E5E7EB"
  border-strong: "#D1D5DB"
  ink: "#111827"
  secondary: "#4B5563"
  muted: "#6B7280"
  brand-default: "#D97706"
  brand-hover: "#B45309"
  brand-soft: "#FEF3C7"
  brand-border: "#FDE68A"
  brand-text: "#92400E"
  ok: "#065F46"
  ok-soft: "#ECFDF5"
  warn: "#92400E"
  warn-soft: "#FFFBEB"
  info: "#3730A3"
  info-soft: "#EEF2FF"
  danger: "#9F1239"
  danger-soft: "#FFF1F2"
typography:
  display:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.06em"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
rounded:
  control: "8px"
  card: "12px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
---

# Design System: RFQ-to-Sales-Order

This design record stays aligned with [`ANTIGRAVITY_DESIGN.md`](./ANTIGRAVITY_DESIGN.md) and the FDE Suite 3-Zone Light-Mode SaaS visual contract (`frontend/src/index.css` + `frontend/src/lib/brand-theme.ts`).

## Overview

**Creative North Star: "Commercial Precision Desk"**

A clean, light-mode SaaS commercial workbench on a `#F8F9FB` canvas with crisp `#FFFFFF` cards, `1px solid #E5E7EB` hairlines, dynamic white-label customer branding, Source Serif 4 editorial display headings, IBM Plex Sans body copy, and IBM Plex Mono tabular numerals.

**Key Characteristics:**

- **3-Zone Master-Detail Shell:** Fixed `240px` Zone A left sidebar (customer header + live white-label tenant switcher + primary nav with `2.5px` brand bar + bottom-pinned System of Record card + user profile chip), Zone B main workspace (4-card KPI strip, Plain-English filter bar, SVG pipeline & cost charts, selectable master table), and Zone C (`380–400px`) right-hand context & staged write-back drawer.
- **Dynamic White-Label Customer Presets:** Live switching across **Current Tools** (`#D97706` Amber), **Granite Flow Controls** (`#BE123C` Crimson), and **Apex Precision** (`#1D4ED8` Cobalt) via CSS custom properties (`--brand`, `--brand-hover`, `--brand-soft`, `--brand-border`, `--brand-text`).
- **Four AI-Native Interaction Patterns:** Confidence-Flagged Extraction (`% confidence · review` with `Accept` / `Edit`), Staged Write-Back (HITL) with live `.t-score-pop` previews, Plain-English View Editing (`Edit this view in plain English`), and Inline Provenance tags (`FROM RFQ PDF`, `FROM ERP PRICING`, `FROM QA-102 NCR`, `FROM 3-WAY PO MATCH`).
- **Zero-Dependency CSS Motion Contract:** `.t-press`, `.t-focus`, `.t-panel-swap`, `.t-drawer-in`, `.t-backdrop-in`, `.t-score-pop`, and `.t-flow-path` with mandatory `@media (prefers-reduced-motion: reduce)` guards and zero `transition-all`.

## Surface & Color Hierarchy

- **Canvas (`#F8F9FB`)**: Page background across all authenticated views and sign-in.
- **Surface (`#FFFFFF`)**: Cards, panels, tables, Zone A sidebar, and mobile header.
- **Hairline Border (`#E5E7EB`)**: `1px solid` card and table dividers (flat hierarchy, no nested cards-in-cards).
- **Dynamic Brand Accent (`var(--brand)`)**: Primary CTA (one per page/drawer), `2.5px` active nav bar, `3px` selected master row border, SVG flow arrows, and margin chart bars.
- **Semantic Status Pills**: Soft-tinted rounded pills in Emerald (`ok`), Amber (`warn`), Indigo (`info`), Rose (`danger`), and Slate (`neutral`).

## Typography

- **Display (`Source Serif 4`)**: Editorial `<h1>` titles (`text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900`). Never used on buttons, table headers, or form labels.
- **Body (`IBM Plex Sans`)**: Clean operational English for tables, descriptions, callouts, and forms.
- **Mono Tabular (`.font-mono-num`, `IBM Plex Mono`)**: All currency totals, unit costs, margins, scrap buffers, part numbers, quote/PO/SO identifiers, and quantities.
- **Micro Labels (`.micro-label`)**: `11px` uppercase semibold (`0.06em` tracking, `#6B7280`) for KPI headings, table columns, section hints, and provenance tags.

## Components & Interactions

- **Buttons (`ui.tsx`)**: One solid `var(--brand)` primary CTA per page/drawer; secondary outline and ghost variants for supporting actions. All interactive controls include `.t-press`, `.t-focus`, and `cursor-pointer`.
- **CopyButton**: Copies Quote #, RFQ #, PO #, SO #, or Part # with emerald copy-state morphing (`Copy` -> `Copied` + Check icon).
- **Tables**: Selectable master rows with `aria-selected`, keyboard `Enter`/`Space` support, `border-l-[3px] border-l-[var(--brand)] bg-[var(--brand-soft)]/40`, and horizontal scroll wrappers (`TableScroll`) so mobile viewports never drop critical columns.
- **PDF Preview**: In-page iframe preview on `QuoteDetailPage` before export.
- **Human-in-the-Loop Safeguards**: Draft quotes require sales manager sign-off; PO mismatches route to Exceptions and require explicit review confirmation before closing.
