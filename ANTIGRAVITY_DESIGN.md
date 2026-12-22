# ANTIGRAVITY_DESIGN.md — RFQ-to-Sales-Order UI/UX Design Contract & Component Playbook

> **Agent Instructions:** Load this file before building or modifying any page, drawer, modal, table, form, or chart in `rfq-to-sales-order` (`sa-101-quote-to-order`) so every future feature matches the existing **FDE Suite 3-Zone Light-Mode SaaS** UI seamlessly. Keep visual tokens synchronized with [`DESIGN.md`](./DESIGN.md), [`frontend/src/index.css`](frontend/src/index.css), and [`frontend/src/lib/brand-theme.ts`](frontend/src/lib/brand-theme.ts).

---

## 1. Visual Tokens & Dynamic White-Label Theming

### Base Light-Mode SaaS Tokens (`frontend/src/index.css`)

| Role | CSS Variable | Hex Value | Tailwind Equivalent |
| :--- | :--- | :--- | :--- |
| App Canvas | `--bg-canvas` | `#F8F9FB` | `bg-[#F8F9FB]` |
| Card / Sidebar / Header | `--bg-surface` | `#FFFFFF` | `bg-white` |
| Subtle / Hover Surface | `--bg-surface-elevated` | `#F3F4F6` | `bg-slate-50` / `bg-slate-100` |
| Hairline Border | `--border-subtle` | `#E5E7EB` | `border-slate-200` (`1px solid`) |
| Strong Input Border | `--border-strong` | `#D1D5DB` | `border-slate-300` |
| Primary Ink | `--text-primary` | `#111827` | `text-slate-900` |
| Secondary Ink | `--text-secondary` | `#4B5563` | `text-slate-600` |
| Muted / Micro Ink | `--text-muted` | `#6B7280` | `text-slate-500` |

### Dynamic Customer Brand Variables (`frontend/src/lib/brand-theme.ts`)
Never hardcode customer brand colors (`amber-600`, `blue-700`, `rose-700`, etc.) on primary CTAs, active nav highlights, selected table rows, or pipeline SVG connectors. Always bind to the CSS custom properties managed by `useBrandTheme()` (persisted in `localStorage` under `sa101:brand-preset`, synchronized across components/tabs via `sa101:brand-change`):

| Preset ID | Customer | Initials | Plant / Connected ERP + CRM | `--brand` | `--brand-hover` | `--brand-soft` | `--brand-border` | `--brand-text` |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `current-tools` *(default)* | **Current Tools** | `CT` | Plant 04 · `SAP SD + Epicor` · `Salesforce CRM` | `#D97706` | `#B45309` | `#FEF3C7` | `#FDE68A` | `#92400E` |
| `granite-flow` | **Granite Flow Controls** | `GF` | Plant 02 · `NetSuite + JobBOSS` · `Dynamics 365` | `#BE123C` | `#9F1239` | `#FFE4E6` | `#FECDD3` | `#9F1239` |
| `apex-precision` | **Apex Precision** | `AP` | Plant 07 · `Acumatica + Epicor` · `HubSpot CRM` | `#1D4ED8` | `#1E40AF` | `#DBEAFE` | `#BFDBFE` | `#1E40AF` |

```tsx
// Standard hook usage in any React component
import { useBrandTheme } from "../lib/brand-theme";
const { preset, presetId, setBrandPreset, presets } = useBrandTheme();

// Safe CSS fallback for Tailwind arbitrary values
className="bg-[var(--brand,#D97706)] hover:bg-[var(--brand-hover,#B45309)] text-white"
```

### Typography Classes (`frontend/src/index.css` + `@fontsource`)
- **`.font-display-serif`**: `"Source Serif 4", Georgia, "Iowan Old Style", Cambria, serif` — standardized on every page `<h1>` (`text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900 font-display-serif`).
- **Body**: `"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif` — clean commercial UI text, tables, forms, and drawer narratives.
- **`.micro-label`**: `11px`, `font-weight: 600`, `uppercase`, `letter-spacing: 0.06em`, `#6B7280` — use for KPI labels, table headers, drawer section titles, and inline provenance tags.
- **`.font-mono-num`**: `"IBM Plex Mono", ui-monospace, monospace` + `font-variant-numeric: tabular-nums` — mandatory on all currency totals, unit costs, scrap risk percentages, margins, part numbers, quote/PO/SO numbers, and quantities.

### Zero-Dependency CSS Motion Contract (`frontend/src/index.css`)
Zero runtime animation dependencies. Never use `transition-all`; always use targeted property transitions or the shared `.t-*` primitives:

- **Physics Tokens on `:root`**:
  - `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)`
  - `--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)`
  - `--dur-fast: 140ms` | `--dur-base: 220ms`

| Utility Class | Behavior | Where to Apply |
| :--- | :--- | :--- |
| `.t-press` | Targeted `140ms` transform/color transition + `scale(0.98)` active press | All interactive buttons, filter chips, stage tiles, copy buttons, nav items |
| `.t-focus` | `:focus-visible` `2px solid var(--brand, #d97706)` ring (`outline-offset: 2px`) | All buttons, links, selects, inputs, and selectable master table rows |
| `.t-panel-swap` | `200ms` fade + `4px` rise (`key={selectedId}`) | Zone C detail drawers when switching selected quote, RFQ, PO/SO, exception, or part |
| `.t-drawer-in` | `220ms` fade + `-4px` slide-in | Active Plain-English filter chip strips, inline editors, alerts, SVG chart hover tooltips, PDF preview |
| `.t-backdrop-in` | `180ms` opacity fade | Mobile sidebar slide-over scrim (`Layout.tsx`) |
| `.t-score-pop` | `240ms` spring micro-scale (`1 -> 1.06 -> 1`) | Keyed quote totals and staged margin extended-price previews |
| `.t-flow-path` | `900ms` SVG `stroke-dashoffset` draw-in (`dasharray: 120`) | Inline SVG Quote-to-Order pipeline connectors (`PipelineVisuals.tsx`) |

- **Mandatory Accessibility Guard:** `@media (prefers-reduced-motion: reduce)` disables animations on `.pulse-dot-stop` and all `.t-*` classes and removes `.t-press` scale transforms. Any new keyframe animation MUST be added to that media query.

---

## 2. Layout Blueprints & Tailwind Class Recipes

### A. 3-Zone Master-Detail Desktop Shell (`Layout.tsx` + Page Workspaces)
All authenticated routes (`/`, `/rfqs`, `/quotes`, `/quotes/:id`, `/orders`, `/exceptions`, `/catalog`) inherit **Zone A** from `Layout.tsx` and compose **Zone B + Zone C** inside the `#F8F9FB` main canvas:

```tsx
{/* Zone A (owned by Layout.tsx): Fixed 240px left sidebar on lg+ */}
<aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
  {/* Top: Brand monogram (var(--brand)) + Customer name + White-Label Tenant <select> + vertical nav (2.5px left brand bar) */}
  {/* Bottom: SYSTEM OF RECORD card (rounded-lg border border-slate-200 bg-slate-50/80 p-3) + User Profile Chip */}
</aside>

{/* Zone B + Zone C wrapper inside each page */}
<div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
  {/* PageHeader: Editorial serif <h1> + status subtitle left; single primary var(--brand) CTA right */}
  <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
    {/* Zone B: Center Workspace */}
    <div className="min-w-0 flex-1 space-y-5">...</div>

    {/* Zone C: Right-Hand Context & Action Drawer (380px standard, 400px on Quote Detail workbench) */}
    <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">...</aside>
  </div>
</div>
```

### B. 4-Card Equal-Height KPI Strip (Zone B)
Always 4 equal-height crisp white cards on a `1px solid #E5E7EB` hairline — no gradient top borders, no colored icon boxes:
```tsx
<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <KpiCard
    label="Active Quote Book"
    value="$48.2k"
    subtext="4 priced quotes on file"
  />
</div>
```

### C. Semantic Status Pills (`ui.tsx`) & Master Table Selected Row
Stick strictly to the 5 soft-tinted semantic pill families:

| Semantic State | Tone Prop | Tailwind Class Recipe |
| :--- | :--- | :--- |
| **Ordered / Matched / Released / Verified** | `ok` | `border-emerald-200 bg-emerald-50 text-emerald-800` |
| **Draft / High Scrap Risk / Review Flag** | `warn` | `border-amber-200 bg-amber-50 text-amber-800` |
| **Approved / Parsed / Alias Crosswalk** | `info` | `border-indigo-200 bg-indigo-50 text-indigo-800` |
| **Open Exception / Mismatch / Critical NCR** | `danger` | `border-rose-200 bg-rose-50 text-rose-800` |
| **Closed / Local Seed / Neutral** | `neutral` | `border-slate-200 bg-slate-100 text-slate-700` |

**Selectable Master Row Treatment:**
```tsx
className={`t-focus cursor-pointer transition-colors ${
  isSelected
    ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
    : "border-l-[3px] border-l-transparent hover:bg-slate-50"
}`}
```

### D. AI Margin & Scrap Advisory Callouts (Zone C)
Use `<Callout tone="emerald" | "amber" />` from `ui.tsx`:
- **Soft Emerald (`emerald`)**: Clean lot history, expedited approval opportunity, or confirmed ERP write-back.
- **Soft Amber (`amber`)**: Titanium/Inconel scrap buffer protection (+8%–12%), NCR defect history, or 3-way PO price/qty variance held from ERP release.

### E. Inline SVG Pipeline Schematic & EvilCharts-Style Cost Breakdown (`PipelineVisuals.tsx`)
All visualizations stay zero-dependency (pure inline SVG + `<defs>`) and follow five strict rules:
1. **Animated Flow Connectors:** `QuoteToOrderPipeline` uses `.t-flow-path` `stroke-dashoffset` draw-in connecting `01 INGEST -> 02 PRICING -> 03 APPROVAL -> 04 PO MATCH -> ERP`, above a flattened hairline-divided 5-column stage strip.
2. **SVG `<defs>` Hatch & Gradients:** `CommercialMarginChart` renders baseline unit cost with diagonal hatch `#rfq-base-hatch`, scrap risk buffer with vertical rose gradient `#rfq-risk-grad`, and gross margin with vertical `var(--brand)` gradient `#rfq-brand-grad`.
3. **Dashed Horizontal Gridlines Only:** `strokeDasharray="3 3" stroke="#E5E7EB"` — never render vertical chart cage lines.
4. **Crisp Tabular Hover Tooltip:** White `rounded-lg border border-slate-200 shadow-md` tooltip displaying color dots, Base Cost, Scrap Buffer %, Gross Margin %, and bold `.font-mono-num` Quoted Price.
5. **Emerald Copy-State Morphing:** `<CopyButton />` transitions cleanly to `border-emerald-200 bg-emerald-50 text-emerald-800` with a Check icon for `1800ms` upon clipboard copy.

---

## 3. Four Signature AI-Native Interaction Patterns

Every workflow that parses documents, applies scrap buffers, or mutates quotes/orders must follow these four patterns:

1. **Confidence-Flagged Extraction:** Any parsed RFQ line or high-risk cost assumption renders `<ConfidenceReviewPill />` (`88% confidence · review` in soft amber) with one-click `Accept` and `Edit` controls — never silently commit uncertain parses.
2. **Staged Write-Back (Human-in-the-Loop):** Margin updates, quote approvals, and exception closures display a `STAGED FOR ...` micro-label, a live `.t-score-pop` extended total preview, and paired confirmation controls (`Reset` secondary outline + solid `var(--brand)` `Confirm updates` / `Approve quote` / `Confirm & close exception`).
3. **Plain-English View Editing:** All primary tables expose `<PlainEnglishFilterBar />` (`Edit this view in plain English`), translating natural-language queries (`"high risk titanium"`, `"draft"`, `"over $5,000"`, `"open mismatch"`) into transparent, removable filter chips.
4. **Inline Provenance:** Ground every table, chart, and Zone C drawer with an uppercase `<ProvenanceTag />` (`FROM RFQ PDF`, `FROM BOM CSV`, `FROM ERP PRICING`, `FROM QA-102 NCR`, `FROM EN-101 CATALOG`, `FROM 3-WAY PO MATCH`, `FROM MOCK ERP`).

---

## 4. Do / Don't Anti-Slop Redlines

| Do | Don't |
| :--- | :--- |
| Use `#F8F9FB` canvas + `#FFFFFF` cards with `1px solid #E5E7EB` borders. | Never add neon dark-mode leftovers, purple/cyan gradients, or drop-shadow glows. |
| Keep cards flat and modular (single white card layer with hairline dividers). | Never nest rounded cards inside rounded cards ("cards-in-cards"). |
| Use **one** solid `var(--brand)` primary CTA per page/drawer; keep secondary actions subtle outline/ghost. | Never place competing bright green, blue, and red buttons next to each other. |
| Stage quote approvals, margin edits, and exception closures behind explicit human confirmation. | Never auto-approve quotes or auto-write mismatched POs to ERP. |
| Keep every queue table horizontally scrollable (`TableScroll`) on mobile viewports (`390px`). | Never drop match detail or scrap buffer columns to cram mobile width. |
| Call `emitDeskRefresh()` (`sa101:refresh`) after any mutation so Zone A System of Record counts stay live. | Never leave stale sidebar badge counts or System of Record totals after ingest/approve/close. |
| Use `.t-press`, `.t-focus`, and targeted transitions with `prefers-reduced-motion` guards. | Never write `transition-all` or add animation runtime libraries (`framer-motion`, `lottie-web`, `animejs`). |
| Write crisp commercial/manufacturing English (`Click a row to inspect`, `Manager sign-off required`). | Never use robotic jargon (`PROVENANCE VERIFIED`, `SELECT ENTITY RECORD`, `INITIALIZING MODULE`). |

---

## 5. Pre-Ship Visual QA Checklist

Before merging any UI change, verify all items:
- [ ] **Typecheck & Build:** `npm run build` (`tsc --noEmit && vite build`) in `frontend/` and `pytest -q` in `backend/` pass with 0 errors.
- [ ] **Desktop 3-Zone (`1440×900`):** Zone A (`240px`), Zone B, and Zone C (`380–400px`) align cleanly with zero horizontal scrollbar, Source Serif 4 `<h1>` titles, and crisp SVG pipeline & margin charts.
- [ ] **All 3 White-Label Tenants:** Switching between **Current Tools** (`#D97706`), **Granite Flow Controls** (`#BE123C`), and **Apex Precision** (`#1D4ED8`) cleanly re-themes primary CTAs, active nav bars, selected master rows, pipeline SVG connectors, and System of Record card with high contrast.
- [ ] **End-to-End Commercial Flow:** Sign in (`sales` / `manager`), ingest RFQ + BOM, review confidence flags, adjust line margin, preview/export PDF, approve quote, validate matching + mismatching PO, and close exception.
- [ ] **Zero Runtime Noise:** Zero browser console errors and zero uncaught exceptions across `/login`, `/`, `/rfqs`, `/quotes`, `/quotes/:id`, `/orders`, `/exceptions`, and `/catalog`.
