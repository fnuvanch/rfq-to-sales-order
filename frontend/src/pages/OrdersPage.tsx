import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, ShieldAlert, Upload } from "lucide-react";
import { api } from "../api";
import {
  Alert,
  Badge,
  Button,
  Callout,
  CopyButton,
  EmptyState,
  FileField,
  KpiCard,
  PageHeader,
  Panel,
  PlainEnglishFilterBar,
  ProvenanceTag,
  SectionHead,
  Select,
  TableScroll,
  money,
  moneyCompact,
  parsePlainEnglishQuery,
  type ActiveFilterChip,
  type BadgeTone,
} from "../components/ui";
import { emitDeskRefresh, useBrandTheme } from "../lib/brand-theme";
import type { PoStatus, PurchaseOrder, Quote, SalesOrder } from "../types";
import { poStatusLabel } from "../types";

function poTone(status: PoStatus): BadgeTone {
  switch (status) {
    case "matched":
      return "ok";
    case "exception":
      return "danger";
    case "received":
      return "info";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

type SelectedItem =
  | { kind: "so"; order: SalesOrder }
  | { kind: "po"; po: PurchaseOrder };

export default function OrdersPage() {
  const navigate = useNavigate();
  const { preset } = useBrandTheme();

  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [quoteId, setQuoteId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [chips, setChips] = useState<ActiveFilterChip[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  async function refresh() {
    const [nextQuotes, nextOrders, nextPos] = await Promise.all([
      api.quotes(),
      api.salesOrders(),
      api.purchaseOrders(),
    ]);
    setQuotes(nextQuotes.filter((quote) => quote.status === "approved"));
    setOrders(nextOrders);
    setPos(nextPos);
    if (selectedKey === null) {
      if (nextOrders.length > 0) setSelectedKey(`so-${nextOrders[0].id}`);
      else if (nextPos.length > 0) setSelectedKey(`po-${nextPos[0].id}`);
    }
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Select a customer PO JSON or PDF file first.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.ingestPo(file, quoteId ? Number(quoteId) : undefined);
      await refresh();
      emitDeskRefresh();
      setSelectedKey(`po-${result.id}`);
      if (result.status === "matched") {
        setNotice(`${result.po_number} passed 3-way match and wrote a Sales Order to ${preset.erp}.`);
      } else {
        setNotice(`${result.po_number} flagged a mismatch and routed to the Exception Queue.`);
      }
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PO validation failed");
    } finally {
      setBusy(false);
    }
  }

  function applyQuery(raw: string) {
    const parsed = parsePlainEnglishQuery(raw);
    setChips((prev) => {
      const existing = new Set(prev.map((c) => c.id));
      return [...prev, ...parsed.filter((c) => !existing.has(c.id))];
    });
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      for (const chip of chips) {
        if (chip.kind === "minTotal" && order.total < Number(chip.value)) return false;
        if (chip.kind === "status" && chip.value === "open") return false;
        if (chip.kind === "text") {
          const hay = `${order.so_number} ${order.customer_name} ${order.status}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [orders, chips]);

  const filteredPos = useMemo(() => {
    return pos.filter((po) => {
      for (const chip of chips) {
        if (chip.kind === "status") {
          if (chip.value === "open" && po.status !== "exception") return false;
          if (chip.value === "matched" && po.status !== "matched") return false;
        }
        if (chip.kind === "text") {
          const hay = `${po.po_number} ${po.quote_number} ${po.customer_name} ${po.match_summary}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [pos, chips]);

  const selectedItem = useMemo<SelectedItem | null>(() => {
    if (selectedKey?.startsWith("so-")) {
      const id = Number(selectedKey.slice(3));
      const found = filteredOrders.find((o) => o.id === id);
      if (found) return { kind: "so", order: found };
    }
    if (selectedKey?.startsWith("po-")) {
      const id = Number(selectedKey.slice(3));
      const found = filteredPos.find((p) => p.id === id);
      if (found) return { kind: "po", po: found };
    }
    if (filteredOrders.length > 0) return { kind: "so", order: filteredOrders[0] };
    if (filteredPos.length > 0) return { kind: "po", po: filteredPos[0] };
    return null;
  }, [selectedKey, filteredOrders, filteredPos]);

  const releasedValue = orders.reduce((sum, o) => sum + o.total, 0);
  const exceptionPos = pos.filter((p) => p.status === "exception").length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="PO-to-Order 3-Way Match"
        description={`Validate incoming customer POs against approved quotes. Clean matches release a Sales Order to ${preset.erp}; variances route to Exceptions.`}
        actions={
          <Button variant="secondary" onClick={() => navigate("/exceptions")}>
            Exception queue
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="ok">{notice}</Alert> : null}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        {/* Zone B */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Released Sales Orders"
              value={orders.length}
              subtext={`Written to ${preset.erp.split("+")[0].trim()}`}
              tone={orders.length > 0 ? "ok" : "default"}
            />
            <KpiCard
              label="Booked Order Value"
              value={releasedValue > 0 ? moneyCompact(releasedValue) : "$0.00"}
              subtext="3-way price & qty verified"
            />
            <KpiCard
              label="Approved Quotes Ready"
              value={quotes.length}
              subtext="Eligible for PO binding"
            />
            <KpiCard
              label="Mismatched POs"
              value={exceptionPos}
              subtext="Held for commercial review"
              tone={exceptionPos > 0 ? "danger" : "default"}
            />
          </div>

          {/* PO Validation Upload Panel */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="Validate Customer Purchase Order"
              provenance="3-WAY MATCH ENGINE"
              hint="Checks part, quantity & unit price"
            />
            <form onSubmit={onSubmit} className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
              <FileField
                label="Purchase order JSON or PDF"
                accept=".json,.pdf,.txt"
                file={file}
                onFile={setFile}
              />
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-800">Approved quote</span>
                <Select value={quoteId} onChange={(event) => setQuoteId(event.target.value)}>
                  <option value="">Auto-detect from PO / latest approved</option>
                  {quotes.map((quote) => (
                    <option key={quote.id} value={quote.id}>
                      {quote.quote_number} · {quote.customer_name} ({money(quote.total)})
                    </option>
                  ))}
                </Select>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 md:col-span-2">
                <p className="text-xs text-slate-500">
                  Use <span className="font-mono-num text-slate-700">po_northstar_match.json</span> or{" "}
                  <span className="font-mono-num text-slate-700">po_northstar_mismatch.json</span>.
                </p>
                <Button disabled={busy} type="submit">
                  <Upload size={14} aria-hidden="true" />
                  {busy ? "Running 3-way match..." : "Validate PO & push order"}
                </Button>
              </div>
            </form>
          </Panel>

          <PlainEnglishFilterBar
            placeholder="Edit this view in plain English (e.g. 'matched', 'open mismatch', 'northstar', 'over $5,000')..."
            suggestions={["matched", "open mismatch", "northstar"]}
            chips={chips}
            onApplyQuery={applyQuery}
            onRemoveChip={(id) => setChips((prev) => prev.filter((c) => c.id !== id))}
            onClearAll={() => setChips([])}
          />

          {/* Sales Orders Master Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="Released Sales Orders"
              provenance="FROM MOCK ERP"
              hint={`${filteredOrders.length} orders`}
            />
            {filteredOrders.length === 0 ? (
              <EmptyState
                title="No sales orders released yet"
                body="Approve a quote and upload a matching customer PO above to push a sales order."
              />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">Sales Order</th>
                      <th className="micro-label px-4 py-2.5">Customer</th>
                      <th className="micro-label px-4 py-2.5 text-right">Total</th>
                      <th className="micro-label px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((order) => {
                      const key = `so-${order.id}`;
                      const isSelected = selectedItem?.kind === "so" && selectedItem.order.id === order.id;
                      return (
                        <tr
                          key={order.id}
                          tabIndex={0}
                          aria-selected={isSelected}
                          onClick={() => setSelectedKey(key)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedKey(key);
                            }
                          }}
                          className={`t-focus cursor-pointer transition-colors ${
                            isSelected
                              ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                              : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3 font-mono-num text-xs font-semibold text-slate-900">
                            {order.so_number}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">{order.customer_name}</td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-slate-900">
                            {money(order.total)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone="ok" dot>
                              {order.status}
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

          {/* Purchase Orders Master Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="Received Purchase Orders"
              provenance="FROM 3-WAY PO MATCH"
              hint={`${filteredPos.length} received`}
            />
            {filteredPos.length === 0 ? (
              <EmptyState
                title="No purchase orders received"
                body="Upload po_northstar_match.json after approving a quote to run the 3-way check."
              />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">PO</th>
                      <th className="micro-label px-4 py-2.5">Quote</th>
                      <th className="micro-label px-4 py-2.5">Match Summary</th>
                      <th className="micro-label px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPos.map((po) => {
                      const key = `po-${po.id}`;
                      const isSelected = selectedItem?.kind === "po" && selectedItem.po.id === po.id;
                      return (
                        <tr
                          key={po.id}
                          tabIndex={0}
                          aria-selected={isSelected}
                          onClick={() => setSelectedKey(key)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedKey(key);
                            }
                          }}
                          className={`t-focus cursor-pointer align-top transition-colors ${
                            isSelected
                              ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                              : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3 font-mono-num text-xs font-semibold text-slate-900">
                            {po.po_number}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-xs text-slate-600">
                            {po.quote_number || "Unassigned"}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{po.match_summary}</td>
                          <td className="px-4 py-3">
                            <Badge tone={poTone(po.status)} dot>
                              {poStatusLabel(po.status)}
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

        {/* Zone C: Selected Order / PO Context Drawer */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">
          {selectedItem?.kind === "so" ? (
            <div key={`so-${selectedItem.order.id}`} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <ProvenanceTag source="FROM MOCK ERP" />
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selectedItem.order.so_number}
                      </h3>
                      <CopyButton value={selectedItem.order.so_number} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{selectedItem.order.customer_name}</p>
                  </div>
                  <Badge tone="ok" dot>
                    {selectedItem.order.status}
                  </Badge>
                </div>

                <div className="divide-y divide-slate-100">
                  {selectedItem.order.lines.map((line) => (
                    <div key={line.line_no} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                      <div>
                        <p className="font-mono-num font-semibold text-slate-900">{line.part_number}</p>
                        <p className="text-[11px] text-slate-500">
                          {line.quantity} pcs · due {line.due_date || "TBD"}
                        </p>
                      </div>
                      <span className="font-mono-num font-semibold text-slate-900">
                        {money(line.unit_price * line.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-slate-200 px-4 py-4">
                  <div className="flex items-baseline justify-between">
                    <span className="micro-label">Order total</span>
                    <span className="font-mono-num text-lg font-bold text-slate-900">
                      {money(selectedItem.order.total)}
                    </span>
                  </div>
                  <Callout title="ERP Write-Back Confirmed" tone="emerald">
                    Three-way part, quantity, and unit-price match passed. Sales order committed to {preset.erp} ledger.
                  </Callout>
                </div>
              </Panel>
            </div>
          ) : selectedItem?.kind === "po" ? (
            <div key={`po-${selectedItem.po.id}`} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <ProvenanceTag source="FROM 3-WAY PO MATCH" />
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selectedItem.po.po_number}
                      </h3>
                      <CopyButton value={selectedItem.po.po_number} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {selectedItem.po.customer_name || "Customer PO"} · Quote {selectedItem.po.quote_number || "Unassigned"}
                    </p>
                  </div>
                  <Badge tone={poTone(selectedItem.po.status)} dot>
                    {poStatusLabel(selectedItem.po.status)}
                  </Badge>
                </div>

                <div className="divide-y divide-slate-100">
                  {selectedItem.po.lines.map((line) => (
                    <div key={line.id} className="px-4 py-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num font-semibold text-slate-900">
                          {line.canonical_part_number || line.raw_part_number}
                        </span>
                        <span className="font-mono-num text-slate-800">
                          {line.quantity} × {money(line.unit_price)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">{line.match_detail}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-slate-200 px-4 py-4">
                  {selectedItem.po.status === "exception" ? (
                    <>
                      <Callout title="3-Way Match Variance Held" tone="amber">
                        {selectedItem.po.match_summary} ERP write-back was blocked pending human review.
                      </Callout>
                      <Button className="w-full" onClick={() => navigate("/exceptions")}>
                        <ShieldAlert size={14} aria-hidden="true" />
                        Review in Exception Queue
                        <ArrowRight size={13} aria-hidden="true" />
                      </Button>
                    </>
                  ) : (
                    <Callout title="3-Way Match Cleared" tone="emerald">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        {selectedItem.po.match_summary}
                      </span>
                    </Callout>
                  )}
                </div>
              </Panel>
            </div>
          ) : (
            <Panel className="p-5">
              <ProvenanceTag source="FROM 3-WAY PO MATCH" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">No PO or order selected</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Upload a customer PO JSON or PDF above to run automated part, quantity, and unit-price verification against an approved quote.
              </p>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
