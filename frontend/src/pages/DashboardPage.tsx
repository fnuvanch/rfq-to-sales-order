import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, FilePlus2, FileText, RotateCcw } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import {
  CommercialMarginChart,
  QuoteToOrderPipeline,
  type MarginBarDatum,
  type PipelineStage,
} from "../components/PipelineVisuals";
import {
  Alert,
  Badge,
  Button,
  Callout,
  ConfidenceReviewPill,
  CopyButton,
  KpiCard,
  PageHeader,
  Panel,
  PlainEnglishFilterBar,
  ProvenanceTag,
  SectionHead,
  TableScroll,
  money,
  moneyCompact,
  parsePlainEnglishQuery,
  pct,
  type ActiveFilterChip,
  type BadgeTone,
} from "../components/ui";
import { emitDeskRefresh, useBrandTheme } from "../lib/brand-theme";
import type { Dashboard, NcrRecord, Part, Quote, QuoteStatus, Rfq, SalesOrder } from "../types";
import { quoteStatusLabel } from "../types";

function quoteTone(status: QuoteStatus): BadgeTone {
  switch (status) {
    case "ordered":
      return "ok";
    case "approved":
      return "info";
    case "draft":
      return "warn";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

interface DeskRow {
  id: string;
  kind: "quote" | "rfq" | "part";
  code: string;
  title: string;
  customer: string;
  status: string;
  statusTone: BadgeTone;
  total: number;
  riskPct: number;
  marginPct: number;
  confidence: number;
  highRisk: boolean;
  material: string;
  quote?: Quote;
  rfq?: Rfq;
  part?: Part;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { preset } = useBrandTheme();

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [ncrs, setNcrs] = useState<NcrRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [chips, setChips] = useState<ActiveFilterChip[]>([]);
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [acceptedIds, setAcceptedIds] = useState<Record<string, boolean>>({});
  const [stagedMarginDelta, setStagedMarginDelta] = useState<number>(0);
  const [busyAction, setBusyAction] = useState(false);

  async function loadAll() {
    const [dash, nextQuotes, nextRfqs, nextOrders, nextParts, nextNcrs] = await Promise.all([
      api.dashboard(),
      api.quotes(),
      api.rfqs(),
      api.salesOrders(),
      api.parts(),
      api.ncrs(),
    ]);
    setDashboard(dash);
    setQuotes(nextQuotes);
    setRfqs(nextRfqs);
    setOrders(nextOrders);
    setParts(nextParts);
    setNcrs(nextNcrs);
  }

  useEffect(() => {
    loadAll().catch((err: Error) => setError(err.message));
  }, []);

  const masterRows = useMemo<DeskRow[]>(() => {
    const rows: DeskRow[] = [];

    for (const quote of quotes) {
      const maxRisk = Math.max(0, ...quote.lines.map((l) => l.risk_buffer_pct));
      const avgMargin =
        quote.lines.length > 0
          ? quote.lines.reduce((sum, l) => sum + l.margin_pct, 0) / quote.lines.length
          : 0.28;
      const materials = quote.lines.map((l) => l.material).join(", ");
      rows.push({
        id: `quote-${quote.id}`,
        kind: "quote",
        code: quote.quote_number,
        title: `${quote.lines.length} line${quote.lines.length === 1 ? "" : "s"} · ${quote.lines[0]?.part_number ?? "Quote"}`,
        customer: quote.customer_name || "Commercial Account",
        status: quoteStatusLabel(quote.status),
        statusTone: quoteTone(quote.status),
        total: quote.total,
        riskPct: maxRisk,
        marginPct: avgMargin,
        confidence: maxRisk >= 0.08 ? 0.91 : 0.98,
        highRisk: maxRisk >= 0.08,
        material: materials,
        quote,
      });
    }

    // Add unquoted parsed RFQs so they are actionable right from the master table
    for (const rfq of rfqs) {
      if (rfq.status === "parsed") {
        const minConf = Math.min(1, ...rfq.lines.map((l) => l.parse_confidence));
        const materials = rfq.lines.map((l) => l.material).join(", ");
        const hasRiskMat = /titanium|ti-6al|inconel/i.test(materials);
        rows.push({
          id: `rfq-${rfq.id}`,
          kind: "rfq",
          code: rfq.rfq_number,
          title: `${rfq.lines.length} parsed line${rfq.lines.length === 1 ? "" : "s"} · due ${rfq.due_date || "TBD"}`,
          customer: rfq.customer_name || "Incoming Customer",
          status: "Parsed RFQ",
          statusTone: "info",
          total: 0,
          riskPct: hasRiskMat ? 0.08 : 0.04,
          marginPct: 0.28,
          confidence: minConf,
          highRisk: hasRiskMat || minConf < 0.9,
          material: materials,
          rfq,
        });
      }
    }

    // If database has no quotes/RFQs yet, surface the canonical catalog pricing profiles so the desk is immediately inspectable
    if (rows.length === 0 && parts.length > 0) {
      for (const part of parts) {
        const partNcrs = ncrs.filter((n) => n.part_number === part.part_number);
        const lot = partNcrs.reduce((s, n) => s + n.lot_qty, 0);
        const scrap = partNcrs.reduce((s, n) => s + n.scrap_qty, 0);
        const scrapRate = lot > 0 ? scrap / lot : 0;
        const isExotic = /titanium|inconel/i.test(part.material_family);
        const riskPct = scrapRate >= 0.08 || partNcrs.length >= 2 ? 0.12 : isExotic || scrapRate >= 0.04 ? 0.08 : 0.0;
        const estBase = part.routing_hours * 135 + part.blank_weight_lb * (isExotic ? 42 : 12);
        const estQuote = estBase * (1 + riskPct) * 1.28;
        rows.push({
          id: `part-${part.id}`,
          kind: "part",
          code: part.part_number,
          title: `${part.part_name} (Rev ${part.current_revision})`,
          customer: part.source_system,
          status: riskPct >= 0.08 ? "High risk" : "Standard",
          statusTone: riskPct >= 0.12 ? "danger" : riskPct >= 0.08 ? "warn" : "ok",
          total: estQuote * 10,
          riskPct,
          marginPct: 0.28,
          confidence: riskPct >= 0.08 ? 0.89 : 0.97,
          highRisk: riskPct >= 0.08,
          material: part.material,
          part,
        });
      }
    }

    return rows;
  }, [quotes, rfqs, parts, ncrs]);

  const filteredRows = useMemo(() => {
    return masterRows.filter((row) => {
      if (activeStageId) {
        if (activeStageId === "rfqs" && row.kind !== "rfq") return false;
        if (activeStageId === "drafts" && row.quote?.status !== "draft") return false;
        if (activeStageId === "approved" && row.quote?.status !== "approved") return false;
        if (activeStageId === "orders" && row.quote?.status !== "ordered") return false;
      }

      for (const chip of chips) {
        if (chip.kind === "status") {
          const s = row.status.toLowerCase();
          if (!s.includes(chip.value)) return false;
        } else if (chip.kind === "risk") {
          if (!row.highRisk) return false;
        } else if (chip.kind === "material") {
          if (!row.material.toLowerCase().includes(chip.value)) return false;
        } else if (chip.kind === "minTotal") {
          if (row.total < Number(chip.value)) return false;
        } else if (chip.kind === "text") {
          const hay = `${row.code} ${row.title} ${row.customer} ${row.material} ${row.status}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [masterRows, chips, activeStageId]);

  const selectedRow = useMemo(() => {
    return filteredRows.find((r) => r.id === selectedRowId) ?? filteredRows[0] ?? null;
  }, [filteredRows, selectedRowId]);

  // Reset staged margin delta when switching selected row
  useEffect(() => {
    setStagedMarginDelta(0);
  }, [selectedRow?.id]);

  // Build EvilCharts-style margin & scrap buffer breakdown
  const chartData = useMemo<MarginBarDatum[]>(() => {
    if (quotes.length > 0 && quotes[0].lines.length > 0) {
      return quotes
        .flatMap((q) => q.lines)
        .slice(0, 6)
        .map((line) => {
          const base = line.unit_cost * line.quantity;
          const risk = base * line.risk_buffer_pct;
          const margin = Math.max(0, line.extended_price - base - risk);
          return {
            id: `ql-${line.id}`,
            label: line.part_number,
            subtitle: `${line.quantity} pcs · ${line.material}`,
            baseCost: base,
            riskBuffer: risk,
            marginAmount: margin,
            riskPct: line.risk_buffer_pct,
            marginPct: line.margin_pct,
          };
        });
    }

    return parts.slice(0, 6).map((part) => {
      const partNcrs = ncrs.filter((n) => n.part_number === part.part_number);
      const isExotic = /titanium|inconel/i.test(part.material_family);
      const riskPct = partNcrs.length >= 2 ? 0.12 : isExotic || partNcrs.length === 1 ? 0.08 : 0.04;
      const base = (part.routing_hours * 135 + part.blank_weight_lb * (isExotic ? 42 : 12)) * 10;
      const risk = base * riskPct;
      const margin = (base + risk) * 0.28;
      return {
        id: `p-${part.id}`,
        label: part.part_number,
        subtitle: `10-pc benchmark · ${part.material}`,
        baseCost: base,
        riskBuffer: risk,
        marginAmount: margin,
        riskPct,
        marginPct: 0.28,
      };
    });
  }, [quotes, parts, ncrs]);

  function applyQuery(raw: string) {
    const parsed = parsePlainEnglishQuery(raw);
    setChips((prev) => {
      const existing = new Set(prev.map((c) => c.id));
      return [...prev, ...parsed.filter((c) => !existing.has(c.id))];
    });
  }

  async function handleApproveSelectedQuote(quote: Quote) {
    setBusyAction(true);
    setError(null);
    setNotice(null);
    try {
      await api.approveQuote(quote.id);
      await loadAll();
      emitDeskRefresh();
      setNotice(`${quote.quote_number} approved and staged for 3-way PO match.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDraftFromRfq(rfq: Rfq) {
    setBusyAction(true);
    setError(null);
    try {
      const created = await api.createQuote(rfq.id);
      emitDeskRefresh();
      navigate(`/quotes/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not draft quote");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleApplyStagedMargin(quote: Quote) {
    if (stagedMarginDelta === 0 || quote.lines.length === 0) return;
    setBusyAction(true);
    setError(null);
    setNotice(null);
    try {
      const line = quote.lines[0];
      const targetPct = Math.max(0.12, Math.min(0.8, line.margin_pct + stagedMarginDelta / 100));
      await api.adjustMargin(quote.id, line.id, Number(targetPct.toFixed(4)));
      await loadAll();
      emitDeskRefresh();
      setStagedMarginDelta(0);
      setNotice(`Updated ${line.part_number} margin to ${pct(targetPct)} on ${quote.quote_number}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Margin update failed");
    } finally {
      setBusyAction(false);
    }
  }

  if (error && !dashboard) return <Alert>{error}</Alert>;
  if (!dashboard) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 rounded-lg bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl border border-slate-200 bg-white p-4" />
          ))}
        </div>
      </div>
    );
  }

  const pipelineValue = quotes.reduce((sum, q) => sum + q.total, 0);
  const releasedValue = orders.reduce((sum, o) => sum + o.total, 0);

  const pipelineStages: PipelineStage[] = [
    {
      id: "rfqs",
      code: "STAGE 01",
      label: "Ingested RFQs",
      count: dashboard.rfq_count,
      sublabel: "Email & BOM parsed",
      to: "/rfqs",
    },
    {
      id: "drafts",
      code: "STAGE 02",
      label: "Draft Quotes",
      count: dashboard.draft_quotes,
      sublabel: "Scrap-priced review",
      to: "/quotes",
      tone: "brand",
    },
    {
      id: "approved",
      code: "STAGE 03",
      label: "Approved Quotes",
      count: dashboard.approved_quotes,
      sublabel: "Awaiting customer PO",
      to: "/quotes",
    },
    {
      id: "exceptions",
      code: "STAGE 04",
      label: "PO Exceptions",
      count: dashboard.open_exceptions,
      sublabel: "3-way mismatch queue",
      to: "/exceptions",
      tone: "danger",
    },
    {
      id: "orders",
      code: "STAGE 05",
      label: "ERP Sales Orders",
      count: dashboard.sales_orders,
      sublabel: `Released to ${preset.erp.split("+")[0].trim()}`,
      to: "/orders",
      tone: "ok",
    },
  ];

  const isCatalogFallback = quotes.length === 0 && rfqs.every((r) => r.status !== "parsed");
  const stagedPreviewTotal = selectedRow
    ? selectedRow.total * (1 + stagedMarginDelta / 100)
    : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales Command Desk"
        description={`${preset.plantLabel} · ${preset.erp} · Scrap-aware RFQ pricing, manager approval, and 3-way PO release.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate("/orders")}>
              Match customer PO
            </Button>
            <Button onClick={() => navigate("/rfqs")}>
              <FilePlus2 size={15} aria-hidden="true" />
              New RFQ ingest
            </Button>
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="ok">{notice}</Alert> : null}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        {/* Zone B: Center Workspace */}
        <div className="min-w-0 flex-1 space-y-5">
          <PlainEnglishFilterBar
            placeholder="Edit this view in plain English (e.g. 'high risk titanium', 'draft', 'over $5,000')..."
            suggestions={["high risk", "titanium", "draft", "approved"]}
            chips={chips}
            onApplyQuery={applyQuery}
            onRemoveChip={(id) => setChips((prev) => prev.filter((c) => c.id !== id))}
            onClearAll={() => {
              setChips([]);
              setActiveStageId(null);
            }}
          />

          {/* 4-Card Equal-Height KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Active Quote Book"
              value={pipelineValue > 0 ? moneyCompact(pipelineValue) : "$0.00"}
              subtext={`${quotes.length} priced quote${quotes.length === 1 ? "" : "s"} on file`}
              popKey={pipelineValue}
            />
            <KpiCard
              label="Pending Approval"
              value={dashboard.draft_quotes}
              subtext={`${dashboard.approved_quotes} approved ready for PO`}
              tone={dashboard.draft_quotes > 0 ? "warn" : "default"}
            />
            <KpiCard
              label="Released Sales Orders"
              value={dashboard.sales_orders}
              subtext={releasedValue > 0 ? `${moneyCompact(releasedValue)} pushed to ERP` : "3-way PO matched"}
              tone={dashboard.sales_orders > 0 ? "ok" : "default"}
            />
            <KpiCard
              label="Open PO Exceptions"
              value={dashboard.open_exceptions}
              subtext={`${dashboard.high_risk_parts.length} high-risk catalog parts`}
              tone={dashboard.open_exceptions > 0 ? "danger" : "default"}
            />
          </div>

          {/* Quote-to-Order Pipeline Schematic (.t-flow-path) */}
          <QuoteToOrderPipeline
            stages={pipelineStages}
            activeStageId={activeStageId}
            onSelectStage={(stage) => {
              if (stage.id === "exceptions") {
                navigate("/exceptions");
                return;
              }
              if (isCatalogFallback) {
                navigate(stage.to);
                return;
              }
              setActiveStageId((prev) => (prev === stage.id ? null : stage.id));
            }}
          />

          {/* EvilCharts-Style Cost / Scrap Buffer / Margin Breakdown */}
          <CommercialMarginChart
            title={quotes.length > 0 ? "Quote Line Cost & Scrap Buffer Mix" : "10-Piece Catalog Pricing & Scrap Buffer Benchmark"}
            provenance={quotes.length > 0 ? "FROM ERP PRICING" : "FROM EN-101 / QA-102 SEED"}
            data={chartData}
          />

          {/* Selectable Master Pipeline Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title={isCatalogFallback ? "High-Risk & Quoteable Catalog Baseline" : "Active Quote & RFQ Pipeline"}
              provenance={isCatalogFallback ? "FROM EN-101 CATALOG" : "FROM ERP QUOTE LEDGER"}
              hint={`${filteredRows.length} shown · click a row to inspect`}
            />
            <TableScroll>
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="micro-label px-4 py-2.5">Reference</th>
                    <th className="micro-label px-4 py-2.5">Account / Source</th>
                    <th className="micro-label px-4 py-2.5">Scrap Buffer</th>
                    <th className="micro-label px-4 py-2.5 text-right">Value</th>
                    <th className="micro-label px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((row) => {
                    const isSelected = selectedRow?.id === row.id;
                    return (
                      <tr
                        key={row.id}
                        tabIndex={0}
                        aria-selected={isSelected}
                        onClick={() => setSelectedRowId(row.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedRowId(row.id);
                          }
                        }}
                        className={`t-focus cursor-pointer transition-colors ${
                          isSelected
                            ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                            : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-mono-num text-xs font-semibold text-slate-900">{row.code}</p>
                          <p className="mt-0.5 max-w-[240px] truncate text-xs text-slate-500">{row.title}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">{row.customer}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono-num text-xs font-semibold ${
                              row.riskPct >= 0.08 ? "text-amber-700" : "text-slate-600"
                            }`}
                          >
                            +{pct(row.riskPct)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-slate-900">
                          {row.total > 0 ? money(row.total) : "Unpriced"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={row.statusTone} dot>
                            {row.status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroll>
          </Panel>
        </div>

        {/* Zone C: Right-Hand Context & Action Drawer (380px) */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">
          {selectedRow ? (
            <div key={selectedRow.id} className="t-panel-swap space-y-4">
              {/* Context & Provenance Card */}
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <ProvenanceTag
                      source={
                        selectedRow.kind === "quote"
                          ? "FROM ERP PRICING"
                          : selectedRow.kind === "rfq"
                            ? "FROM RFQ PDF"
                            : "FROM EN-101 / QA-102"
                      }
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selectedRow.code}
                      </h3>
                      <CopyButton value={selectedRow.code} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{selectedRow.customer}</p>
                  </div>
                  <Badge tone={selectedRow.statusTone} dot>
                    {selectedRow.status}
                  </Badge>
                </div>

                <div className="space-y-3.5 px-4 py-4">
                  {/* Confidence-Flagged Extraction */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <span className="micro-label">Pricing / parse confidence</span>
                    <ConfidenceReviewPill
                      confidence={selectedRow.confidence}
                      accepted={Boolean(acceptedIds[selectedRow.id])}
                      onAccept={() =>
                        setAcceptedIds((prev) => ({ ...prev, [selectedRow.id]: true }))
                      }
                      onEdit={() => {
                        if (selectedRow.quote) navigate(`/quotes/${selectedRow.quote.id}`);
                        else if (selectedRow.rfq) navigate("/rfqs");
                        else navigate("/catalog");
                      }}
                    />
                  </div>

                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="micro-label">Estimated value</dt>
                      <dd
                        key={stagedPreviewTotal}
                        className="t-score-pop mt-1 font-mono-num text-base font-bold text-slate-900"
                      >
                        {selectedRow.total > 0 ? money(stagedPreviewTotal) : "Pending quote"}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Scrap risk buffer</dt>
                      <dd className="mt-1 font-mono-num text-base font-bold text-amber-700">
                        +{pct(selectedRow.riskPct)}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Target margin</dt>
                      <dd className="mt-1 font-mono-num text-sm font-semibold text-slate-800">
                        {pct(selectedRow.marginPct + stagedMarginDelta / 100)}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Alloy family</dt>
                      <dd className="mt-1 truncate text-xs font-medium text-slate-800">
                        {selectedRow.material || "Mixed catalog"}
                      </dd>
                    </div>
                  </dl>

                  {/* AI Recommendation / Margin Advisory Callout */}
                  {selectedRow.highRisk ? (
                    <Callout title="AI Margin & Scrap Advisory" tone="amber">
                      {selectedRow.code} carries elevated scrap exposure (+{pct(selectedRow.riskPct)} buffer from QA-102 NCR history and exotic alloy routing). Preserve the buffer before manager sign-off to prevent margin erosion.
                    </Callout>
                  ) : (
                    <Callout title="AI Commercial Recommendation" tone="emerald">
                      Clean lot history with low NCR variance. Eligible for expedited approval and straight-through 3-way PO conversion into {preset.erp}.
                    </Callout>
                  )}

                  {/* Staged Write-Back (HITL) Footer */}
                  <div className="border-t border-slate-200 pt-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="micro-label">
                        {selectedRow.quote?.status === "draft"
                          ? "Staged for ERP quote release"
                          : selectedRow.rfq
                            ? "Staged for pricing engine"
                            : "Commercial next step"}
                      </span>
                      {selectedRow.quote?.status === "draft" ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setStagedMarginDelta((d) => Math.max(-5, d - 1))}
                            className="t-press t-focus h-6 w-6 cursor-pointer rounded border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            aria-label="Decrease margin by 1%"
                          >
                            -
                          </button>
                          <span className="font-mono-num min-w-[40px] text-center text-[11px] font-semibold text-slate-700">
                            {stagedMarginDelta >= 0 ? `+${stagedMarginDelta}%` : `${stagedMarginDelta}%`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setStagedMarginDelta((d) => Math.min(10, d + 1))}
                            className="t-press t-focus h-6 w-6 cursor-pointer rounded border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            aria-label="Increase margin by 1%"
                          >
                            +
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {selectedRow.quote ? (
                        <>
                          {stagedMarginDelta !== 0 && selectedRow.quote.status === "draft" ? (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setStagedMarginDelta(0)}
                                disabled={busyAction}
                              >
                                <RotateCcw size={13} aria-hidden="true" />
                                Reset
                              </Button>
                              <Button
                                size="sm"
                                className="flex-1"
                                disabled={busyAction}
                                onClick={() => void handleApplyStagedMargin(selectedRow.quote!)}
                              >
                                Confirm margin update
                              </Button>
                            </>
                          ) : selectedRow.quote.status === "draft" && user?.role === "sales_manager" ? (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => navigate(`/quotes/${selectedRow.quote!.id}`)}
                              >
                                <FileText size={13} aria-hidden="true" />
                                Line editor
                              </Button>
                              <Button
                                size="sm"
                                className="flex-1"
                                disabled={busyAction}
                                onClick={() => void handleApproveSelectedQuote(selectedRow.quote!)}
                              >
                                <CheckCircle2 size={14} aria-hidden="true" />
                                {busyAction ? "Approving..." : "Approve quote"}
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => navigate(`/quotes/${selectedRow.quote!.id}`)}
                              >
                                Open quote
                              </Button>
                              <Button
                                size="sm"
                                className="flex-1"
                                onClick={() => navigate("/orders")}
                              >
                                Push to PO match
                                <ArrowRight size={13} aria-hidden="true" />
                              </Button>
                            </>
                          )}
                        </>
                      ) : selectedRow.rfq ? (
                        <>
                          <Button variant="secondary" size="sm" onClick={() => navigate("/rfqs")}>
                            Review lines
                          </Button>
                          <Button
                            size="sm"
                            className="flex-1"
                            disabled={busyAction}
                            onClick={() => void handleDraftFromRfq(selectedRow.rfq!)}
                          >
                            {busyAction ? "Pricing..." : "Draft priced quote"}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="secondary" size="sm" onClick={() => navigate("/catalog")}>
                            Part ledger
                          </Button>
                          <Button size="sm" className="flex-1" onClick={() => navigate("/rfqs")}>
                            Ingest sample RFQ
                            <ArrowRight size={13} aria-hidden="true" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          ) : null}

          {/* Connected Suite Adapters Card */}
          <Panel className="overflow-hidden">
            <SectionHead title="Suite Signal Adapters" provenance="FAIL-OPEN SEED" />
            <ul className="divide-y divide-slate-100">
              {Object.entries(dashboard.sibling_status).map(([name, status]) => (
                <li key={name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <span className="font-mono-num font-semibold text-slate-800">{name}</span>
                  <Badge tone={status.reachable ? "ok" : "neutral"} dot>
                    {status.reachable ? "Live HTTP" : "Local seed"}
                  </Badge>
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-100 px-4 py-2.5">
              <p className="text-[11px] text-slate-500">
                High-risk watch parts:{" "}
                <span className="font-mono-num font-medium text-slate-700">
                  {dashboard.high_risk_parts.join(", ") || "None"}
                </span>
              </p>
              <Link
                to="/catalog"
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-text,#92400E)] hover:underline"
              >
                Inspect canonical crosswalk
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
