import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, FileSpreadsheet, Upload } from "lucide-react";
import { api } from "../api";
import {
  Alert,
  Badge,
  Button,
  Callout,
  ConfidenceReviewPill,
  CopyButton,
  EmptyState,
  FileField,
  KpiCard,
  PageHeader,
  Panel,
  PlainEnglishFilterBar,
  ProvenanceTag,
  SectionHead,
  TableScroll,
  parsePlainEnglishQuery,
  type ActiveFilterChip,
  type BadgeTone,
} from "../components/ui";
import { emitDeskRefresh } from "../lib/brand-theme";
import type { Quote, Rfq, RfqStatus } from "../types";
import { rfqStatusLabel } from "../types";

function rfqTone(status: RfqStatus): BadgeTone {
  switch (status) {
    case "quoted":
      return "ok";
    case "parsed":
      return "info";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export default function RfqPage() {
  const navigate = useNavigate();
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [email, setEmail] = useState<File | null>(null);
  const [bom, setBom] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draftingId, setDraftingId] = useState<number | null>(null);

  const [chips, setChips] = useState<ActiveFilterChip[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState<number | null>(null);
  const [acceptedLineIds, setAcceptedLineIds] = useState<Record<number, boolean>>({});
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [qtyOverrides, setQtyOverrides] = useState<Record<number, number>>({});

  async function refresh() {
    const [nextRfqs, nextQuotes] = await Promise.all([api.rfqs(), api.quotes()]);
    setRfqs(nextRfqs);
    setQuotes(nextQuotes);
    if (nextRfqs.length > 0 && selectedRfqId === null) {
      setSelectedRfqId(nextRfqs[0].id);
    }
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!email) {
      setError("Select an RFQ email file (.txt or .eml) before parsing.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const rfq = await api.ingestRfq(email, bom);
      await refresh();
      emitDeskRefresh();
      const quote = await api.createQuote(rfq.id);
      emitDeskRefresh();
      navigate(`/quotes/${quote.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "RFQ ingest failed");
    } finally {
      setBusy(false);
    }
  }

  async function draftQuote(rfqId: number) {
    setDraftingId(rfqId);
    setError(null);
    try {
      const quote = await api.createQuote(rfqId);
      emitDeskRefresh();
      navigate(`/quotes/${quote.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not draft quote");
    } finally {
      setDraftingId(null);
    }
  }

  function quoteForRfq(rfqId: number): Quote | undefined {
    return quotes.find((quote) => quote.rfq_id === rfqId);
  }

  function applyQuery(raw: string) {
    const parsed = parsePlainEnglishQuery(raw);
    setChips((prev) => {
      const existing = new Set(prev.map((c) => c.id));
      return [...prev, ...parsed.filter((c) => !existing.has(c.id))];
    });
  }

  const filteredRfqs = useMemo(() => {
    return rfqs.filter((rfq) => {
      for (const chip of chips) {
        if (chip.kind === "status" && rfq.status !== chip.value) return false;
        if (chip.kind === "risk") {
          const hasLowConf = rfq.lines.some((l) => l.parse_confidence < 0.95);
          if (!hasLowConf) return false;
        }
        if (chip.kind === "material") {
          const match = rfq.lines.some((l) => l.material.toLowerCase().includes(chip.value));
          if (!match) return false;
        }
        if (chip.kind === "text") {
          const hay = `${rfq.rfq_number} ${rfq.customer_name} ${rfq.subject} ${rfq.lines.map((l) => l.canonical_part_number || l.raw_part_number).join(" ")}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [rfqs, chips]);

  const selectedRfq =
    filteredRfqs.find((r) => r.id === selectedRfqId) ?? filteredRfqs[0] ?? null;

  const totalLines = rfqs.reduce((s, r) => s + r.lines.length, 0);
  const flaggedLines = rfqs.reduce(
    (s, r) => s + r.lines.filter((l) => l.parse_confidence < 0.95 && !acceptedLineIds[l.id]).length,
    0,
  );
  const parsedPending = rfqs.filter((r) => r.status === "parsed").length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="RFQ Ingest & Extraction"
        description="Upload customer RFQ emails (.txt, .eml) with optional BOM spreadsheets (.csv, .xlsx) to resolve part aliases and draft scrap-aware quotes."
        actions={
          <Button variant="secondary" onClick={() => navigate("/quotes")}>
            View quote register
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        {/* Zone B */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Ingested RFQs"
              value={rfqs.length}
              subtext="Email & BOM packages"
            />
            <KpiCard
              label="Parsed Line Items"
              value={totalLines}
              subtext="Resolved to canonical catalog"
            />
            <KpiCard
              label="Awaiting Quote"
              value={parsedPending}
              subtext="Ready for pricing engine"
              tone={parsedPending > 0 ? "warn" : "default"}
            />
            <KpiCard
              label="Confidence Flags"
              value={flaggedLines}
              subtext="Lines below 95% threshold"
              tone={flaggedLines > 0 ? "warn" : "ok"}
            />
          </div>

          {/* Upload Panel */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="Upload RFQ Package"
              provenance="FROM RFQ EMAIL + BOM"
              hint="Sample files live in samples/"
            />
            <form onSubmit={onSubmit} className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
              <FileField
                label="RFQ email (.txt or .eml)"
                accept=".txt,.eml"
                file={email}
                onFile={setEmail}
              />
              <FileField
                label="BOM CSV or Excel (optional)"
                accept=".csv,.xlsx,.xls"
                file={bom}
                onFile={setBom}
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 md:col-span-2">
                <p className="text-xs text-slate-500">
                  Try <span className="font-mono-num text-slate-700">rfq_northstar_aero.txt</span> +{" "}
                  <span className="font-mono-num text-slate-700">bom_northstar.csv</span> for deterministic PO match.
                </p>
                <Button disabled={busy} type="submit">
                  <Upload size={14} aria-hidden="true" />
                  {busy ? "Parsing & pricing..." : "Parse RFQ & draft quote"}
                </Button>
              </div>
            </form>
          </Panel>

          <PlainEnglishFilterBar
            placeholder="Edit this view in plain English (e.g. 'parsed', 'quoted', 'high risk', 'northstar')..."
            suggestions={["parsed", "quoted", "titanium", "inconel"]}
            chips={chips}
            onApplyQuery={applyQuery}
            onRemoveChip={(id) => setChips((prev) => prev.filter((c) => c.id !== id))}
            onClearAll={() => setChips([])}
          />

          {/* Selectable Master RFQ Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="RFQ Register"
              provenance="FROM RFQ INGEST QUEUE"
              hint={`${filteredRfqs.length} shown · click a row to review`}
            />
            {filteredRfqs.length === 0 ? (
              <EmptyState
                title="No RFQs match this view"
                body="Upload rfq_northstar_aero.txt and bom_northstar.csv above to parse lines and draft the first quote."
              />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">RFQ</th>
                      <th className="micro-label px-4 py-2.5">Customer</th>
                      <th className="micro-label px-4 py-2.5">Lines</th>
                      <th className="micro-label px-4 py-2.5">Confidence</th>
                      <th className="micro-label px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRfqs.map((rfq) => {
                      const isSelected = selectedRfq?.id === rfq.id;
                      const minConf = Math.min(1, ...rfq.lines.map((l) => l.parse_confidence));
                      const allAccepted = rfq.lines.every(
                        (l) => l.parse_confidence >= 0.95 || acceptedLineIds[l.id],
                      );
                      return (
                        <tr
                          key={rfq.id}
                          tabIndex={0}
                          aria-selected={isSelected}
                          onClick={() => setSelectedRfqId(rfq.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedRfqId(rfq.id);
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
                              {rfq.rfq_number}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Due {rfq.due_date || "unspecified"}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-slate-800">
                            {rfq.customer_name}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-xs text-slate-700">
                            {rfq.lines.length}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={allAccepted ? "ok" : "warn"} dot>
                              {allAccepted ? "Verified" : `${Math.round(minConf * 100)}% review`}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={rfqTone(rfq.status)} dot>
                              {rfqStatusLabel(rfq.status)}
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

        {/* Zone C: Right-Hand Extraction Review & Action Drawer */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">
          {selectedRfq ? (
            <div key={selectedRfq.id} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ProvenanceTag source="FROM RFQ PDF" />
                      {selectedRfq.bom_filename ? <ProvenanceTag source="FROM BOM CSV" /> : null}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selectedRfq.rfq_number}
                      </h3>
                      <CopyButton value={selectedRfq.rfq_number} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {selectedRfq.customer_name} · due {selectedRfq.due_date || "unspecified"}
                    </p>
                  </div>
                  <Badge tone={rfqTone(selectedRfq.status)} dot>
                    {rfqStatusLabel(selectedRfq.status)}
                  </Badge>
                </div>

                {/* Extracted Lines with Confidence-Flagged Review */}
                <div className="divide-y divide-slate-100">
                  {selectedRfq.lines.map((line) => {
                    const effectiveQty = qtyOverrides[line.id] ?? line.quantity;
                    const aliasMapped =
                      line.canonical_part_number &&
                      line.raw_part_number &&
                      line.canonical_part_number !== line.raw_part_number;

                    return (
                      <div key={line.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono-num text-xs font-semibold text-slate-900">
                              {line.canonical_part_number || line.raw_part_number}{" "}
                              <span className="font-normal text-slate-500">Rev {line.revision || "—"}</span>
                            </p>
                            {aliasMapped ? (
                              <p className="mt-0.5 text-[11px] text-amber-700">
                                Alias {line.raw_part_number} → {line.canonical_part_number}
                              </p>
                            ) : null}
                            <p className="mt-0.5 text-xs text-slate-600">{line.material || "Standard stock"}</p>
                          </div>
                          <span className="font-mono-num shrink-0 text-xs font-semibold text-slate-900">
                            {effectiveQty} pcs
                          </span>
                        </div>

                        <div className="mt-2">
                          <ConfidenceReviewPill
                            confidence={line.parse_confidence}
                            accepted={Boolean(acceptedLineIds[line.id])}
                            onAccept={() =>
                              setAcceptedLineIds((prev) => ({ ...prev, [line.id]: true }))
                            }
                            onEdit={() =>
                              setEditingLineId((prev) => (prev === line.id ? null : line.id))
                            }
                          />
                        </div>

                        {editingLineId === line.id ? (
                          <div className="t-drawer-in mt-2.5 flex items-center gap-2 border-t border-slate-100 pt-2">
                            <label className="text-[11px] font-medium text-slate-600">
                              Verified qty
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={effectiveQty}
                              onChange={(event) =>
                                setQtyOverrides((prev) => ({
                                  ...prev,
                                  [line.id]: Math.max(1, Number(event.target.value) || 1),
                                }))
                              }
                              className="t-focus h-7 w-20 rounded-md border border-slate-200 px-2 font-mono-num text-xs"
                            />
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setAcceptedLineIds((prev) => ({ ...prev, [line.id]: true }));
                                setEditingLineId(null);
                              }}
                            >
                              Save
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-3 border-t border-slate-200 px-4 py-4">
                  {selectedRfq.parse_notes ? (
                    <Callout title="AI Extraction Notes" tone="amber">
                      {selectedRfq.parse_notes}
                    </Callout>
                  ) : (
                    <Callout title="Alias & BOM Resolution" tone="emerald">
                      All {selectedRfq.lines.length} part lines resolved against the canonical catalog and are ready for scrap-aware pricing.
                    </Callout>
                  )}

                  {/* Staged Write-Back Action */}
                  <div className="border-t border-slate-100 pt-3">
                    <p className="micro-label">Staged for ERP pricing engine</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {(() => {
                        const linked = quoteForRfq(selectedRfq.id);
                        if (selectedRfq.status === "quoted" && linked) {
                          return (
                            <Button
                              className="w-full"
                              onClick={() => navigate(`/quotes/${linked.id}`)}
                            >
                              Open {linked.quote_number}
                              <ArrowRight size={14} aria-hidden="true" />
                            </Button>
                          );
                        }
                        return (
                          <Button
                            className="w-full"
                            disabled={draftingId === selectedRfq.id}
                            onClick={() => void draftQuote(selectedRfq.id)}
                          >
                            <FileSpreadsheet size={14} aria-hidden="true" />
                            {draftingId === selectedRfq.id ? "Drafting quote..." : "Draft priced quote"}
                          </Button>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          ) : (
            <Panel className="p-5">
              <ProvenanceTag source="FROM RFQ PDF" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">No RFQ selected</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Upload a customer RFQ email and BOM spreadsheet to inspect extracted lines, verify low-confidence fields, and launch the pricing engine.
              </p>
              <div className="mt-4">
                <Callout title="Bundled Walkthrough Samples" tone="emerald">
                  Start with <span className="font-mono-num font-semibold">samples/rfq_northstar_aero.txt</span> and{" "}
                  <span className="font-mono-num font-semibold">samples/bom_northstar.csv</span>. You can also inspect{" "}
                  <Link to="/catalog" className="underline">
                    canonical aliases
                  </Link>{" "}
                  before uploading.
                </Callout>
              </div>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
