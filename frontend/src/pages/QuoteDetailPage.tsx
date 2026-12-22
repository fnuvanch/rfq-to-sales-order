import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  RotateCcw,
  ShoppingCart,
  X,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { CommercialMarginChart, type MarginBarDatum } from "../components/PipelineVisuals";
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
  ProvenanceTag,
  SectionHead,
  TableScroll,
  money,
  pct,
  type BadgeTone,
} from "../components/ui";
import { emitDeskRefresh, useBrandTheme } from "../lib/brand-theme";
import type { Quote, QuoteLine, QuoteStatus } from "../types";
import { quoteStatusLabel } from "../types";

function toneFor(status: QuoteStatus): BadgeTone {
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

export default function QuoteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { preset } = useBrandTheme();

  const [quote, setQuote] = useState<Quote | null>(null);
  const [selectedLineId, setSelectedLineId] = useState<number | null>(null);
  const [draftMarginPct, setDraftMarginPct] = useState<string>("");
  const [acceptedLines, setAcceptedLines] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  async function load() {
    if (!id) return;
    const loaded = await api.quote(Number(id));
    setQuote(loaded);
    setSelectedLineId((prev) =>
      prev && loaded.lines.some((l) => l.id === prev) ? prev : loaded.lines[0]?.id ?? null,
    );
    setError(null);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [id]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectedLine: QuoteLine | null = useMemo(() => {
    if (!quote) return null;
    return quote.lines.find((l) => l.id === selectedLineId) ?? quote.lines[0] ?? null;
  }, [quote, selectedLineId]);

  useEffect(() => {
    if (selectedLine) {
      setDraftMarginPct(String(Math.round(selectedLine.margin_pct * 1000) / 10));
    }
  }, [selectedLine?.id, selectedLine?.margin_pct]);

  const chartData = useMemo<MarginBarDatum[]>(() => {
    if (!quote) return [];
    return quote.lines.map((line) => {
      const base = line.unit_cost * line.quantity;
      const risk = base * line.risk_buffer_pct;
      const margin = Math.max(0, line.extended_price - base - risk);
      return {
        id: String(line.id),
        label: line.part_number,
        subtitle: `${line.quantity} pcs · ${line.material}`,
        baseCost: base,
        riskBuffer: risk,
        marginAmount: margin,
        riskPct: line.risk_buffer_pct,
        marginPct: line.margin_pct,
      };
    });
  }, [quote]);

  async function saveMargin() {
    if (!quote || !selectedLine) return;
    const parsed = Number(draftMarginPct);
    if (Number.isNaN(parsed)) {
      setError("Enter a valid margin percentage.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.adjustMargin(quote.id, selectedLine.id, parsed / 100);
      setQuote(updated);
      emitDeskRefresh();
      setNotice(`Updated ${selectedLine.part_number} margin to ${parsed}%.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Margin update failed");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!quote) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.approveQuote(quote.id);
      setQuote(updated);
      emitDeskRefresh();
      setNotice(`${updated.quote_number} approved and ready for customer PO matching.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setBusy(false);
    }
  }

  async function previewPdf() {
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await api.fetchQuotePdf(quote.id);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF preview failed");
    } finally {
      setBusy(false);
    }
  }

  if (error && !quote) return <Alert>{error}</Alert>;
  if (!quote) return <p className="text-sm text-slate-500">Loading quote workbench...</p>;

  const avgMargin =
    quote.lines.length > 0
      ? quote.lines.reduce((s, l) => s + l.margin_pct, 0) / quote.lines.length
      : 0;
  const maxRisk = Math.max(0, ...quote.lines.map((l) => l.risk_buffer_pct));
  const totalNcrs = quote.lines.reduce((s, l) => s + l.ncr_count, 0);

  const currentMarginNum = selectedLine ? Math.round(selectedLine.margin_pct * 1000) / 10 : 0;
  const parsedDraftMargin = Number(draftMarginPct);
  const hasUnsavedMargin =
    selectedLine !== null &&
    quote.status === "draft" &&
    !Number.isNaN(parsedDraftMargin) &&
    Math.abs(parsedDraftMargin - currentMarginNum) >= 0.05;

  const stagedLineUnitPrice = selectedLine
    ? selectedLine.unit_cost *
      (1 + selectedLine.risk_buffer_pct) *
      (1 + (Number.isNaN(parsedDraftMargin) ? selectedLine.margin_pct : parsedDraftMargin / 100))
    : 0;
  const stagedLineExtended = selectedLine ? stagedLineUnitPrice * selectedLine.quantity : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/quotes"
          className="t-focus inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Quote Register
        </Link>
        <div className="flex items-center gap-2">
          <CopyButton value={quote.quote_number} label="Copy quote #" />
          <Badge tone={toneFor(quote.status)} dot>
            {quoteStatusLabel(quote.status)}
          </Badge>
        </div>
      </div>

      <PageHeader
        title={quote.quote_number}
        description={`${quote.customer_name} · Prepared for ${preset.name} (${preset.plantLabel})`}
        actions={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => void previewPdf()}>
              <Eye size={14} aria-hidden="true" />
              Preview PDF
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                void api
                  .downloadQuotePdf(quote.id, quote.quote_number)
                  .catch((err: Error) => setError(err.message))
              }
            >
              <Download size={14} aria-hidden="true" />
              Export PDF
            </Button>
            {quote.status === "draft" && user?.role === "sales_manager" ? (
              <Button disabled={busy} onClick={() => void approve()}>
                <CheckCircle2 size={14} aria-hidden="true" />
                Approve quote
              </Button>
            ) : quote.status === "approved" ? (
              <Button onClick={() => navigate("/orders")}>
                <ShoppingCart size={14} aria-hidden="true" />
                Match PO
              </Button>
            ) : null}
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="ok">{notice}</Alert> : null}

      {previewUrl ? (
        <Panel className="t-drawer-in overflow-hidden">
          <SectionHead
            title="Branded Quote PDF Preview"
            provenance="GENERATED PDF"
            right={
              <Button variant="secondary" size="sm" onClick={() => setPreviewUrl(null)}>
                <X size={13} aria-hidden="true" />
                Close preview
              </Button>
            }
          />
          <iframe
            title={`${quote.quote_number} PDF preview`}
            src={previewUrl}
            className="h-[640px] w-full bg-slate-100"
          />
        </Panel>
      ) : null}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        {/* Zone B */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Quote Total"
              value={money(quote.total)}
              subtext={`${quote.currency} · ${quote.lines.length} priced line${quote.lines.length === 1 ? "" : "s"}`}
              popKey={quote.total}
            />
            <KpiCard
              label="Blended Margin"
              value={pct(avgMargin)}
              subtext="After scrap & alloy buffers"
            />
            <KpiCard
              label="Peak Scrap Buffer"
              value={`+${pct(maxRisk)}`}
              subtext={`${totalNcrs} linked NCR record${totalNcrs === 1 ? "" : "s"}`}
              tone={maxRisk >= 0.08 ? "warn" : "default"}
            />
            <KpiCard
              label="Approval Gate"
              value={quoteStatusLabel(quote.status)}
              subtext={quote.approved_by ? `Signed by ${quote.approved_by}` : "Manager sign-off required"}
              tone={quote.status === "ordered" || quote.status === "approved" ? "ok" : "warn"}
            />
          </div>

          <CommercialMarginChart
            title="Line Cost, Scrap Buffer & Commercial Margin"
            provenance="FROM ERP PRICING"
            data={chartData}
          />

          {/* Selectable Quote Lines Master Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="Priced Line Breakdown"
              provenance="FROM HISTORICAL JOBS + QA-102 NCR"
              hint="Click a line to inspect & tune margin"
            />
            <TableScroll>
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="micro-label px-4 py-2.5">Part / Material</th>
                    <th className="micro-label px-4 py-2.5 text-right">Qty</th>
                    <th className="micro-label px-4 py-2.5 text-right">Unit Cost</th>
                    <th className="micro-label px-4 py-2.5 text-right">Scrap Buffer</th>
                    <th className="micro-label px-4 py-2.5 text-right">Margin</th>
                    <th className="micro-label px-4 py-2.5 text-right">Extended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quote.lines.map((line) => {
                    const isSelected = selectedLine?.id === line.id;
                    return (
                      <tr
                        key={line.id}
                        tabIndex={0}
                        aria-selected={isSelected}
                        onClick={() => setSelectedLineId(line.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedLineId(line.id);
                          }
                        }}
                        className={`t-focus cursor-pointer transition-colors ${
                          isSelected
                            ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                            : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-mono-num text-xs font-semibold text-slate-900">
                            {line.part_number}{" "}
                            <span className="font-normal text-slate-500">Rev {line.revision}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {line.description} · {line.material}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs text-slate-700">
                          {line.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs text-slate-700">
                          {money(line.unit_cost)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Badge tone={line.risk_buffer_pct >= 0.08 ? "warn" : "neutral"}>
                            +{pct(line.risk_buffer_pct)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-slate-900">
                          {pct(line.margin_pct)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs font-bold text-slate-900">
                          {money(line.extended_price)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroll>
          </Panel>
        </div>

        {/* Zone C: Line Inspector & Staged Write-Back (400px) */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[400px]">
          {selectedLine ? (
            <div key={selectedLine.id} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ProvenanceTag source="FROM ERP PRICING" />
                      <ProvenanceTag source="FROM QA-102 NCR" />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selectedLine.part_number}
                      </h3>
                      <CopyButton value={selectedLine.part_number} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {selectedLine.description} · Rev {selectedLine.revision}
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-sm font-bold text-slate-900">
                    {selectedLine.quantity} pcs
                  </span>
                </div>

                <div className="space-y-4 px-4 py-4">
                  {/* Confidence-Flagged Extraction on Scrap & Cost Basis */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <span className="micro-label">Cost &amp; scrap basis</span>
                    <ConfidenceReviewPill
                      confidence={selectedLine.risk_buffer_pct >= 0.08 ? 0.88 : 0.97}
                      accepted={Boolean(acceptedLines[selectedLine.id])}
                      onAccept={() =>
                        setAcceptedLines((prev) => ({ ...prev, [selectedLine.id]: true }))
                      }
                      onEdit={() => {
                        const input = document.getElementById("line-margin-input");
                        input?.focus();
                      }}
                    />
                  </div>

                  {/* Cost Ledger Breakdown */}
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="micro-label">Material cost</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-slate-900">
                        {money(selectedLine.material_cost)}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Conversion cost</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-slate-900">
                        {money(selectedLine.conversion_cost)}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Historical unit</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-slate-800">
                        {money(selectedLine.historical_unit_cost)}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Scrap rate / NCRs</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-amber-700">
                        {pct(selectedLine.scrap_rate)} · {selectedLine.ncr_count} NCR
                      </dd>
                    </div>
                  </dl>

                  {/* Risk Reason & Sibling Advisory Callout */}
                  <Callout
                    title={
                      selectedLine.risk_buffer_pct >= 0.08
                        ? `AI Scrap Buffer Advisory (+${pct(selectedLine.risk_buffer_pct)})`
                        : "AI Margin Recommendation"
                    }
                    tone={selectedLine.risk_buffer_pct >= 0.08 ? "amber" : "emerald"}
                  >
                    <p>{selectedLine.risk_reason}</p>
                    {selectedLine.sibling_context ? (
                      <p className="mt-1.5 font-mono-num text-[11px] opacity-90">
                        {selectedLine.sibling_context}
                      </p>
                    ) : null}
                  </Callout>

                  {/* Staged Write-Back Margin Control */}
                  <div className="space-y-3 border-t border-slate-200 pt-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="micro-label">
                        {hasUnsavedMargin ? "Staged margin update" : "Line commercial pricing"}
                      </span>
                      <span className="font-mono-num text-xs text-slate-500">
                        Base floor {pct(selectedLine.base_margin_pct)}
                      </span>
                    </div>

                    {quote.status === "draft" ? (
                      <div className="flex items-center gap-3">
                        <label htmlFor="line-margin-input" className="text-xs font-medium text-slate-700">
                          Margin %
                        </label>
                        <input
                          id="line-margin-input"
                          type="number"
                          min={12}
                          max={80}
                          step={0.5}
                          value={draftMarginPct}
                          disabled={busy}
                          onChange={(event) => setDraftMarginPct(event.target.value)}
                          className="t-focus h-9 w-24 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-sm font-semibold text-slate-900"
                        />
                        <div className="ml-auto text-right">
                          <p className="micro-label">Preview extended</p>
                          <p
                            key={stagedLineExtended}
                            className="t-score-pop font-mono-num text-sm font-bold text-slate-900"
                          >
                            {money(stagedLineExtended)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">Locked margin</span>
                        <span className="font-mono-num font-semibold text-slate-900">
                          {pct(selectedLine.margin_pct)} · {money(selectedLine.extended_price)}
                        </span>
                      </div>
                    )}

                    {/* Paired Staged Write-Back Footer */}
                    {quote.status === "draft" ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {hasUnsavedMargin ? (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy}
                              onClick={() => setDraftMarginPct(String(currentMarginNum))}
                            >
                              <RotateCcw size={13} aria-hidden="true" />
                              Reset
                            </Button>
                            <Button
                              size="sm"
                              className="flex-1"
                              disabled={busy}
                              onClick={() => void saveMargin()}
                            >
                              {busy ? "Saving..." : "Confirm updates"}
                            </Button>
                          </>
                        ) : user?.role === "sales_manager" ? (
                          <Button className="w-full" disabled={busy} onClick={() => void approve()}>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            {busy ? "Approving..." : "Approve quote & unlock PO match"}
                          </Button>
                        ) : (
                          <p className="text-xs text-slate-500">
                            A sales manager must sign off before this draft can be matched to a customer PO.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </Panel>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
