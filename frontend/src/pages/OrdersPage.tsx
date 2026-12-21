import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import { Alert, Badge, Button, EmptyState, FileField, PageHeader, Panel, SectionHead, Select, TableScroll, money } from "../components/ui";
import type { PoStatus, PurchaseOrder, Quote, SalesOrder } from "../types";
import { poStatusLabel } from "../types";

function poTone(status: PoStatus): "ok" | "danger" | "neutral" {
  switch (status) {
    case "matched":
      return "ok";
    case "exception":
      return "danger";
    case "received":
      return "neutral";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export default function OrdersPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [quoteId, setQuoteId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const [nextQuotes, nextOrders, nextPos] = await Promise.all([api.quotes(), api.salesOrders(), api.purchaseOrders()]);
    setQuotes(nextQuotes.filter((quote) => quote.status === "approved"));
    setOrders(nextOrders);
    setPos(nextPos);
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a PO JSON or PDF.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.ingestPo(file, quoteId ? Number(quoteId) : undefined);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PO ingest failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="PO to order"
        description="Match customer part, quantity, and price against an approved quote. Failures go to the exception queue."
      />
      <Panel className="mt-6 p-5">
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <FileField label="Purchase order JSON or PDF" accept=".json,.pdf,.txt" file={file} onFile={setFile} />
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-ink">Approved quote</span>
            <Select value={quoteId} onChange={(event) => setQuoteId(event.target.value)}>
              <option value="">Auto-detect from PO / latest approved</option>
              {quotes.map((quote) => (
                <option key={quote.id} value={quote.id}>
                  {quote.quote_number} · {quote.customer_name}
                </option>
              ))}
            </Select>
          </label>
          <div className="md:col-span-2">
            {error ? <Alert>{error}</Alert> : null}
            <Button className="mt-3" disabled={busy} type="submit">
              {busy ? "Matching" : "Validate PO"}
            </Button>
          </div>
        </form>
      </Panel>
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Sales orders" hint="Mock ERP" />
        {orders.length === 0 ? (
          <EmptyState title="No sales orders" body="A matching PO against an approved quote writes a sales order here." />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">Sales order</th>
                  <th className="px-5 py-2 font-medium">Customer</th>
                  <th className="px-5 py-2 font-medium">Total</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-t border-line">
                    <td className="px-5 py-3 font-medium">{order.so_number}</td>
                    <td className="px-5 py-3 text-secondary">{order.customer_name}</td>
                    <td className="px-5 py-3 font-mono tabular">{money(order.total)}</td>
                    <td className="px-5 py-3">
                      <Badge tone="ok">{order.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Purchase orders" hint={`${pos.length} received`} />
        {pos.length === 0 ? (
          <EmptyState title="No purchase orders" body="Upload po_northstar_match.json after a quote is approved." />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">PO</th>
                  <th className="px-5 py-2 font-medium">Quote</th>
                  <th className="px-5 py-2 font-medium">Match</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {pos.map((po) => (
                  <tr key={po.id} className="border-t border-line align-top">
                    <td className="px-5 py-3 font-medium">{po.po_number}</td>
                    <td className="px-5 py-3 text-secondary">{po.quote_number || "Unassigned"}</td>
                    <td className="px-5 py-3 text-secondary">{po.match_summary}</td>
                    <td className="px-5 py-3">
                      <Badge tone={poTone(po.status)}>{poStatusLabel(po.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>
    </div>
  );
}
