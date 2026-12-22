import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, FileText } from "lucide-react";
import { api } from "../api";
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
  parsePlainEnglishQuery,
  type ActiveFilterChip,
  type BadgeTone,
} from "../components/ui";
import { emitDeskRefresh } from "../lib/brand-theme";
import type { ExceptionItem, ExceptionStatus } from "../types";
import { exceptionStatusLabel } from "../types";

function exceptionTone(status: ExceptionStatus): BadgeTone {
  switch (status) {
    case "open":
      return "danger";
    case "closed":
      return "neutral";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export default function ExceptionsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<ExceptionItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [chips, setChips] = useState<ActiveFilterChip[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [confirmedReview, setConfirmedReview] = useState(false);

  async function refresh() {
    const next = await api.exceptions();
    setItems(next);
    if (next.length > 0 && selectedId === null) {
      setSelectedId(next[0].id);
    }
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    setConfirmedReview(false);
  }, [selectedId]);

  async function closeItem(item: ExceptionItem) {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await api.closeException(item.id);
      await refresh();
      emitDeskRefresh();
      setNotice(`Closed mismatch on ${item.po_number || `PO #${item.po_id}`}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close exception");
    } finally {
      setBusyId(null);
    }
  }

  function applyQuery(raw: string) {
    const parsed = parsePlainEnglishQuery(raw);
    setChips((prev) => {
      const existing = new Set(prev.map((c) => c.id));
      return [...prev, ...parsed.filter((c) => !existing.has(c.id))];
    });
  }

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      for (const chip of chips) {
        if (chip.kind === "status" && item.status !== chip.value) return false;
        if (chip.kind === "text") {
          const hay = `${item.po_number} ${item.reason_code} ${item.detail} ${item.status}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [items, chips]);

  const selected =
    filteredItems.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null;

  const openItems = items.filter((item) => item.status === "open");
  const closedItems = items.filter((item) => item.status === "closed");
  const priceMismatches = items.filter((i) => /price/i.test(i.reason_code)).length;
  const qtyOrPartMismatches = items.length - priceMismatches;

  return (
    <div className="space-y-5">
      <PageHeader
        title="PO Exception Queue"
        description="Purchase orders that fail the 3-way check against an approved quote are held here until a commercial reviewer resolves the delta."
        actions={
          <Button variant="secondary" onClick={() => navigate("/orders")}>
            Back to PO match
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
              label="Open Mismatches"
              value={openItems.length}
              subtext="Blocked from ERP release"
              tone={openItems.length > 0 ? "danger" : "ok"}
            />
            <KpiCard
              label="Closed Resolved"
              value={closedItems.length}
              subtext="Reviewed by commercial desk"
            />
            <KpiCard
              label="Unit Price Deltas"
              value={priceMismatches}
              subtext="Customer PO vs approved quote"
              tone={priceMismatches > 0 ? "warn" : "default"}
            />
            <KpiCard
              label="Qty / Part Deltas"
              value={qtyOrPartMismatches}
              subtext="Line count or catalog mismatch"
            />
          </div>

          <PlainEnglishFilterBar
            placeholder="Edit this view in plain English (e.g. 'open', 'closed', 'price', 'PO-8841')..."
            suggestions={["open", "closed", "price"]}
            chips={chips}
            onApplyQuery={applyQuery}
            onRemoveChip={(id) => setChips((prev) => prev.filter((c) => c.id !== id))}
            onClearAll={() => setChips([])}
          />

          <Panel className="overflow-hidden">
            <SectionHead
              title="Mismatch Ledger"
              provenance="FROM 3-WAY PO MATCH"
              hint={`${filteredItems.length} shown · click a row to inspect`}
            />
            {filteredItems.length === 0 ? (
              <EmptyState
                title="No exceptions in queue"
                body="A customer PO with a unit-price, quantity, or part mismatch against its approved quote will appear here."
              />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">PO</th>
                      <th className="micro-label px-4 py-2.5">Reason</th>
                      <th className="micro-label px-4 py-2.5">Variance Detail</th>
                      <th className="micro-label px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((item) => {
                      const isSelected = selected?.id === item.id;
                      return (
                        <tr
                          key={item.id}
                          tabIndex={0}
                          aria-selected={isSelected}
                          onClick={() => setSelectedId(item.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedId(item.id);
                            }
                          }}
                          className={`t-focus cursor-pointer align-top transition-colors ${
                            isSelected
                              ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                              : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3 font-mono-num text-xs font-semibold text-slate-900">
                            {item.po_number || `PO #${item.po_id}`}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={item.status === "open" ? "danger" : "neutral"}>
                              {item.reason_code}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{item.detail}</td>
                          <td className="px-4 py-3">
                            <Badge tone={exceptionTone(item.status)} dot>
                              {exceptionStatusLabel(item.status)}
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

        {/* Zone C: Exception Resolution Drawer */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">
          {selected ? (
            <div key={selected.id} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <ProvenanceTag source="FROM 3-WAY PO MATCH" />
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selected.po_number || `PO #${selected.po_id}`}
                      </h3>
                      <CopyButton value={selected.po_number || `PO-${selected.po_id}`} />
                    </div>
                    <p className="mt-0.5 font-mono-num text-xs text-slate-500">
                      Code: {selected.reason_code}
                    </p>
                  </div>
                  <Badge tone={exceptionTone(selected.status)} dot>
                    {exceptionStatusLabel(selected.status)}
                  </Badge>
                </div>

                <div className="space-y-4 px-4 py-4">
                  <div>
                    <p className="micro-label">Mismatch summary</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{selected.detail}</p>
                  </div>

                  <Callout
                    title="AI Resolution Advisory"
                    tone={selected.status === "open" ? "amber" : "emerald"}
                  >
                    {selected.status === "open"
                      ? "Request a revised customer PO matching the approved quote unit prices, or re-quote with manager sign-off before releasing to ERP. Closing this row marks the variance reviewed without pushing an unverified sales order."
                      : "This mismatch has been reviewed and closed. No unverified sales order was written to ERP."}
                  </Callout>

                  {selected.quote_id ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      onClick={() => navigate(`/quotes/${selected.quote_id}`)}
                    >
                      <FileText size={13} aria-hidden="true" />
                      Inspect linked quote
                    </Button>
                  ) : null}

                  {selected.status === "open" ? (
                    <div className="space-y-3 border-t border-slate-200 pt-3.5">
                      <p className="micro-label">Staged for exception closure</p>
                      <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={confirmedReview}
                          onChange={(event) => setConfirmedReview(event.target.checked)}
                          className="t-focus mt-0.5 h-4 w-4 rounded border-slate-300 accent-[var(--brand,#D97706)]"
                        />
                        <span>I verified the commercial variance and notified the customer or estimator.</span>
                      </label>
                      <Button
                        className="w-full"
                        disabled={!confirmedReview || busyId === selected.id}
                        onClick={() => void closeItem(selected)}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {busyId === selected.id ? "Closing..." : "Confirm & close exception"}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </Panel>
            </div>
          ) : (
            <Panel className="p-5">
              <ProvenanceTag source="FROM 3-WAY PO MATCH" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Queue is clear</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                All received purchase orders matched their approved quotes cleanly. Upload{" "}
                <span className="font-mono-num font-medium text-slate-700">po_northstar_mismatch.json</span>{" "}
                in PO to order to test exception routing.
              </p>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
