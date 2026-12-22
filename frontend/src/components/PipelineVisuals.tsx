import { useState } from "react";
import { money, moneyCompact, pct, ProvenanceTag } from "./ui";

export interface PipelineStage {
  id: string;
  code: string;
  label: string;
  count: number;
  sublabel: string;
  to: string;
  tone?: "default" | "brand" | "ok" | "danger";
}

export function QuoteToOrderPipeline({
  stages,
  activeStageId,
  onSelectStage,
}: {
  stages: PipelineStage[];
  activeStageId?: string | null;
  onSelectStage?: (stage: PipelineStage) => void;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold text-slate-900">Quote-to-Order Flow</h2>
          <ProvenanceTag source="LIVE COMMERCIAL PIPELINE" />
        </div>
        <span className="micro-label">Click a stage to filter</span>
      </div>

      {/* Inline SVG Flow Schematic with .t-flow-path stroke-dashoffset draw-in */}
      <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5">
        <svg
          viewBox="0 0 840 44"
          className="h-9 w-full"
          role="img"
          aria-label="RFQ ingest to ERP sales order pipeline schematic"
        >
          <defs>
            <marker
              id="rfq-flow-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--brand, #D97706)" />
            </marker>
          </defs>

          {[
            { x1: 112, x2: 204 },
            { x1: 318, x2: 410 },
            { x1: 524, x2: 616 },
            { x1: 730, x2: 786 },
          ].map((seg, index) => (
            <path
              key={seg.x1}
              d={`M ${seg.x1} 22 L ${seg.x2} 22`}
              fill="none"
              stroke="var(--brand, #D97706)"
              strokeWidth="1.75"
              strokeLinecap="round"
              markerEnd="url(#rfq-flow-arrow)"
              className="t-flow-path"
              style={{ animationDelay: `${index * 110}ms` }}
            />
          ))}

          {[
            { x: 10, w: 100, text: "01 INGEST" },
            { x: 212, w: 104, text: "02 PRICING" },
            { x: 418, w: 104, text: "03 APPROVAL" },
            { x: 624, w: 104, text: "04 PO MATCH" },
            { x: 790, w: 46, text: "ERP" },
          ].map((node) => (
            <g key={node.text}>
              <rect
                x={node.x}
                y={8}
                width={node.w}
                height={28}
                rx={6}
                fill="#FFFFFF"
                stroke="#E5E7EB"
                strokeWidth="1"
              />
              <text
                x={node.x + node.w / 2}
                y={26}
                textAnchor="middle"
                fill="#4B5563"
                fontSize="10"
                fontWeight="600"
                fontFamily="IBM Plex Mono, monospace"
                letterSpacing="0.04em"
              >
                {node.text}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Flattened architectural columns divided by hairline borders */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
        {stages.map((stage) => {
          const isSelected = activeStageId === stage.id;
          const countColor =
            stage.tone === "danger" && stage.count > 0
              ? "text-rose-700"
              : stage.tone === "ok"
                ? "text-emerald-700"
                : "text-slate-900";

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onSelectStage?.(stage)}
              aria-pressed={isSelected}
              className={`t-press t-focus group flex cursor-pointer flex-col items-start px-4 py-3.5 text-left ${
                isSelected
                  ? "bg-[var(--brand-soft,#FEF3C7)]/45"
                  : "bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="micro-label">{stage.code}</span>
                {isSelected ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand,#D97706)]" />
                ) : null}
              </div>
              <p className={`mt-1.5 font-mono-num text-xl font-bold ${countColor}`}>{stage.count}</p>
              <p className="mt-0.5 text-xs font-medium text-slate-800">{stage.label}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{stage.sublabel}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export interface MarginBarDatum {
  id: string;
  label: string;
  subtitle: string;
  baseCost: number;
  riskBuffer: number;
  marginAmount: number;
  riskPct: number;
  marginPct: number;
}

export function CommercialMarginChart({
  title,
  provenance,
  data,
}: {
  title: string;
  provenance: string;
  data: MarginBarDatum[];
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (data.length === 0) return null;

  const maxTotal = Math.max(
    ...data.map((d) => d.baseCost + d.riskBuffer + d.marginAmount),
    100,
  );
  // Round nice grid ceiling
  const ceiling = Math.ceil(maxTotal / 500) * 500;
  const chartHeight = 168;
  const topPad = 14;
  const bottomPad = 30;
  const leftPad = 52;
  const rightPad = 16;
  const usableHeight = chartHeight - topPad - bottomPad;
  const viewWidth = 640;
  const usableWidth = viewWidth - leftPad - rightPad;
  const groupWidth = usableWidth / data.length;
  const barWidth = Math.min(44, Math.max(24, groupWidth * 0.44));

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const activeDatum = data.find((d) => d.id === hoveredId) ?? null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <ProvenanceTag source={provenance} />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-200" />
            Base cost
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Scrap buffer
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--brand,#D97706)]" />
            Gross margin
          </span>
        </div>
      </div>

      <div className="relative px-4 py-4 sm:px-5">
        <svg
          viewBox={`0 0 ${viewWidth} ${chartHeight}`}
          className="h-48 w-full overflow-visible"
          role="img"
          aria-label={title}
        >
          <defs>
            {/* EvilCharts-style diagonal hatch for baseline historical cost */}
            <pattern
              id="rfq-base-hatch"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="#F1F5F9" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#CBD5E1" strokeWidth="1.5" />
            </pattern>
            {/* Vertical brand gradient for commercial margin */}
            <linearGradient id="rfq-brand-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand, #D97706)" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--brand, #D97706)" stopOpacity="0.65" />
            </linearGradient>
            {/* Vertical rose gradient for NCR/scrap risk buffer */}
            <linearGradient id="rfq-risk-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E11D48" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FB7185" stopOpacity="0.72" />
            </linearGradient>
          </defs>

          {/* Dashed horizontal gridlines only (no vertical cage) */}
          {ticks.map((ratio) => {
            const y = topPad + usableHeight * (1 - ratio);
            const val = ceiling * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={leftPad}
                  y1={y}
                  x2={viewWidth - rightPad}
                  y2={y}
                  stroke="#E5E7EB"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  strokeWidth="1"
                />
                <text
                  x={leftPad - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#6B7280"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {moneyCompact(val)}
                </text>
              </g>
            );
          })}

          {/* Stacked bars with hover hit area */}
          {data.map((item, idx) => {
            const cx = leftPad + groupWidth * idx + groupWidth / 2;
            const x = cx - barWidth / 2;
            const baseH = (item.baseCost / ceiling) * usableHeight;
            const riskH = (item.riskBuffer / ceiling) * usableHeight;
            const marginH = (item.marginAmount / ceiling) * usableHeight;
            const yBase = topPad + usableHeight - baseH;
            const yRisk = yBase - riskH;
            const yMargin = yRisk - marginH;
            const isHovered = hoveredId === item.id;

            return (
              <g
                key={item.id}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="cursor-pointer"
              >
                {/* Hover column wash */}
                {isHovered ? (
                  <rect
                    x={cx - groupWidth * 0.38}
                    y={topPad}
                    width={groupWidth * 0.76}
                    height={usableHeight}
                    rx={6}
                    fill="#F8FAFC"
                  />
                ) : null}

                {/* Base cost hatched bar */}
                <rect
                  x={x}
                  y={yBase}
                  width={barWidth}
                  height={Math.max(baseH, 0)}
                  fill="url(#rfq-base-hatch)"
                  stroke={isHovered ? "#94A3B8" : "#CBD5E1"}
                  strokeWidth="1"
                />
                {/* Scrap risk buffer bar */}
                {riskH > 0.5 ? (
                  <rect
                    x={x}
                    y={yRisk}
                    width={barWidth}
                    height={Math.max(riskH, 1.5)}
                    fill="url(#rfq-risk-grad)"
                  />
                ) : null}
                {/* Commercial margin bar */}
                {marginH > 0.5 ? (
                  <rect
                    x={x}
                    y={yMargin}
                    width={barWidth}
                    height={Math.max(marginH, 1.5)}
                    rx={3}
                    fill="url(#rfq-brand-grad)"
                  />
                ) : null}

                <text
                  x={cx}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  fill={isHovered ? "#111827" : "#4B5563"}
                  fontSize="11"
                  fontWeight={isHovered ? "600" : "500"}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Crisp tabular hover tooltip */}
        {activeDatum ? (
          <div className="t-drawer-in pointer-events-none absolute right-5 top-4 z-10 w-56 rounded-lg border border-slate-200 bg-white p-3 shadow-md">
            <p className="font-mono-num text-xs font-semibold text-slate-900">{activeDatum.label}</p>
            <p className="truncate text-[11px] text-slate-500">{activeDatum.subtitle}</p>
            <dl className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  Base cost
                </dt>
                <dd className="font-mono-num text-slate-800">{money(activeDatum.baseCost)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  Scrap ({pct(activeDatum.riskPct)})
                </dt>
                <dd className="font-mono-num text-rose-700">{money(activeDatum.riskBuffer)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-[var(--brand,#D97706)]" />
                  Margin ({pct(activeDatum.marginPct)})
                </dt>
                <dd className="font-mono-num text-slate-900">{money(activeDatum.marginAmount)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5 font-semibold">
                <dt className="text-slate-900">Quoted price</dt>
                <dd className="font-mono-num text-slate-900">
                  {money(activeDatum.baseCost + activeDatum.riskBuffer + activeDatum.marginAmount)}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>
    </section>
  );
}
