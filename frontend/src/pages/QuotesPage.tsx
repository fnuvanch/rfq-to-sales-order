import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Download, FilePlus2, FileText } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import {
  Alert,
  Badge,
  Button,
  Callout,
  CopyButton,
  EmptyState,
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
import { emitDeskRefresh } from "../lib/brand-theme";
import type { Quote, QuoteStatus } from "../types";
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

export default function QuotesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [chips, setChips] = useState<ActiveFilterChip[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busyApprove, setBusyApprove] = useState(false);

  async function refresh() {
    const next = await api.quotes();
    setQuotes(next);
    if (next.length > 0 && selectedId === null) {
      setSelectedId(next[0].id);
    }
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  function applyQuery(raw: string) {
    const parsed = parsePlainEnglishQuery(raw);
    setChips((prev) => {
      const existing = new Set(prev.map((c) => c.id));
      return [...prev, ...parsed.filter((c) => !existing.has(c.id))];
    });
  }

  const filteredQuotes = useMemo(() => {
    return quotes.filter((quote) => {
      for (const chip of chips) {
        if (chip.kind === "status" && quote.status !== chip.value) return false;
        if (chip.kind === "minTotal" && quote.total < Number(chip.value)) return false;
        if (chip.kind === "risk") {
          const high = quote.lines.some((l) => l.risk_buffer_pct >= 0.08);
          if (!high) return false;
        }
        if (chip.kind === "material") {
          const match = quote.lines.some((l) => l.material.toLowerCase().includes(chip.value));
          if (!match) return false;
        }
        if (chip.kind === "text") {
          const hay = `${quote.quote_number} ${quote.customer_name} ${quote.lines.map((l) => l.part_number).join(" ")}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [quotes, chips]);

  const selected =
    filteredQuotes.find((q) => q.id === selectedId) ?? filteredQuotes[0] ?? null;

  async function approveQuote(quote: Quote) {
    setBusyApprove(true);
    setError(null);
    setNotice(null);
    try {
      await api.approveQuote(quote.id);
      await refresh();
      emitDeskRefresh();
      setNotice(`${quote.quote_number} approved and unlocked for PO match.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setBusyApprove(false);
    }
  }

  const totalValue = quotes.reduce((s, q) => s + q.total, 0);
  const draftCount = quotes.filter((q) => q.status === "draft").length;
  const approvedCount = quotes.filter((q) => q.status === "approved").length;
  const allLines = quotes.flatMap((q) => q.lines);
  const avgMargin =
    allLines.length > 0
      ? allLines.reduce((s, l) => s + l.margin_pct, 0) / allLines.length
      : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quote Register"
        description="Draft quotes stay editable until a sales manager approves them for customer release and 3-way PO matching."
        actions={
          <Button onClick={() => navigate("/rfqs")}>
            <FilePlus2 size={15} aria-hidden="true" />
            New RFQ ingest
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="ok">{notice}</Alert> : null}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        {/* Zone B */}
        <div className="min-w-0 flex-1 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Quoted Value"
              value={totalValue > 0 ? moneyCompact(totalValue) : "$0.00"}
              subtext={`${quotes.length} total quote${quotes.length === 1 ? "" : "s"}`}
            />
            <KpiCard
              label="Draft Review"
              value={draftCount}
              subtext="Margins editable"
              tone={draftCount > 0 ? "warn" : "default"}
            />
            <KpiCard
              label="Approved Ready"
              value={approvedCount}
              subtext="Waiting on customer PO"
              tone={approvedCount > 0 ? "ok" : "default"}
            />
            <KpiCard
              label="Blended Margin"
              value={allLines.length > 0 ? pct(avgMargin) : "—"}
              subtext="After scrap risk buffers"
            />
          </div>

          <PlainEnglishFilterBar
            placeholder="Edit this view in plain English (e.g. 'draft', 'approved', 'over $5,000', 'high risk')..."
            suggestions={["draft", "approved", "high risk", "over $5000"]}
            chips={chips}
            onApplyQuery={applyQuery}
            onRemoveChip={(id) => setChips((prev) => prev.filter((c) => c.id !== id))}
            onClearAll={() => setChips([])}
          />

          <Panel className="overflow-hidden">
            <SectionHead
              title="Commercial Quotes"
              provenance="FROM ERP PRICING"
              hint={`${filteredQuotes.length} shown · click a row to inspect`}
            />
            {filteredQuotes.length === 0 ? (
              <EmptyState
                title="No quotes yet"
                body="Ingest an RFQ email and BOM to generate a scrap-aware quote."
                action={
                  <Link
                    to="/rfqs"
                    className="t-press t-focus inline-flex h-9 items-center rounded-lg bg-[var(--brand,#D97706)] px-3.5 text-sm font-medium text-white hover:bg-[var(--brand-hover,#B45309)]"
                  >
                    Open RFQ ingest
                  </Link>
                }
              />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">Quote</th>
                      <th className="micro-label px-4 py-2.5">Customer</th>
                      <th className="micro-label px-4 py-2.5">Lines</th>
                      <th className="micro-label px-4 py-2.5 text-right">Total</th>
                      <th className="micro-label px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredQuotes.map((quote) => {
                      const isSelected = selected?.id === quote.id;
                      return (
                        <tr
                          key={quote.id}
                          tabIndex={0}
                          aria-selected={isSelected}
                          onClick={() => setSelectedId(quote.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedId(quote.id);
                            }
                          }}
                          className={`t-focus cursor-pointer transition-colors ${
                            isSelected
                              ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                              : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3">
                            <Link
                              to={`/quotes/${quote.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono-num text-xs font-semibold text-slate-900 hover:text-[var(--brand-text,#92400E)] hover:underline"
                            >
                              {quote.quote_number}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">{quote.customer_name}</td>
                          <td className="px-4 py-3 font-mono-num text-xs text-slate-600">
                            {quote.lines.length}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-slate-900">
                            {money(quote.total)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={toneFor(quote.status)} dot>
                              {quoteStatusLabel(quote.status)}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            )}
          </Panel>
        </div>

        {/* Zone C: Quote Quick-Action Drawer */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">
          {selected ? (
            <div key={selected.id} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <ProvenanceTag source="FROM ERP PRICING" />
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selected.quote_number}
                      </h3>
                      <CopyButton value={selected.quote_number} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{selected.customer_name}</p>
                  </div>
                  <Badge tone={toneFor(selected.status)} dot>
                    {quoteStatusLabel(selected.status)}
                  </Badge>
                </div>

                <div className="divide-y divide-slate-100">
                  {selected.lines.map((line) => (
                    <div key={line.id} className="flex items-start justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-mono-num text-xs font-semibold text-slate-900">
                          {line.part_number}{" "}
                          <span className="font-normal text-slate-500">× {line.quantity}</span>
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">{line.material}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <span className="font-mono-num text-[11px] text-amber-700">
                            +{pct(line.risk_buffer_pct)} scrap
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num text-[11px] text-slate-600">
                            {pct(line.margin_pct)} margin
                          </span>
                        </div>
                      </div>
                      <span className="font-mono-num shrink-0 text-xs font-semibold text-slate-900">
                        {money(line.extended_price)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-slate-200 px-4 py-4">
                  <div className="flex items-baseline justify-between">
                    <span className="micro-label">Quote total</span>
                    <span className="font-mono-num text-lg font-bold text-slate-900">
                      {money(selected.total)}
                    </span>
                  </div>

                  {selected.lines.some((l) => l.risk_buffer_pct >= 0.08) ? (
                    <Callout title="AI Scrap Buffer Advisory" tone="amber">
                      One or more lines carry an 8%–12% scrap buffer based on historical NCR lots and alloy machining risk. Review margins in the line workbench before customer release.
                    </Callout>
                  ) : (
                    <Callout title="AI Margin Assessment" tone="emerald">
                      All line margins sit cleanly above the customer tier floor with nominal shop scrap history.
                    </Callout>
                  )}

                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <p className="micro-label">
                      {selected.status === "draft" ? "Staged for manager approval" : "Commercial actions"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void api
                            .downloadQuotePdf(selected.id, selected.quote_number)
                            .catch((err: Error) => setError(err.message))
                        }
                      >
                        <Download size={13} aria-hidden="true" />
                        PDF
                      </Button>
                      <Button
                        variant={selected.status === "draft" && user?.role === "sales_manager" ? "secondary" : "primary"}
                        size="sm"
                        className="flex-1"
                        onClick={() => navigate(`/quotes/${selected.id}`)}
                      >
                        <FileText size={13} aria-hidden="true" />
                        Open workbench
                        <ArrowRight size={13} aria-hidden="true" />
                      </Button>
                    </div>
                    {selected.status === "draft" && user?.role === "sales_manager" ? (
                      <Button
                        className="w-full"
                        disabled={busyApprove}
                        onClick={() => void approveQuote(selected)}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {busyApprove ? "Approving..." : "Approve quote for PO match"}
                      </Button>
                    ) : null}
                    {selected.status === "draft" && user?.role !== "sales_manager" ? (
                      <p className="text-[11px] text-slate-500">
                        Sign in as <span className="font-mono-num font-medium text-slate-700">manager</span> to approve drafts.
                      </p>
                    ) : null}
                  </div>
                </div>
              </Panel>
            </div>
          ) : (
            <Panel className="p-5">
              <ProvenanceTag source="FROM ERP PRICING" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Select a quote</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Click any quote row to inspect line-level scrap risk buffers, export a branded PDF, or approve it for PO matching.
              </p>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
