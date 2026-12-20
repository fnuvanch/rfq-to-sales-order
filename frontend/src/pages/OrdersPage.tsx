import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import { Alert, Badge, Button, Card, money } from "../components/ui";
import type { PurchaseOrder, Quote, SalesOrder } from "../types";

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
    setQuotes(nextQuotes.filter((quote) => quote.status === "approved" || quote.status === "ordered"));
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
      <h1 className="font-serif text-3xl">PO to order</h1>
      <p className="mt-2 text-sm text-secondary">
        Match customer part, quantity, and price against an approved quote. Failures go to the exception queue.
      </p>
      <Card className="mt-6">
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-secondary">Purchase order JSON or PDF</span>
            <input type="file" accept=".json,.pdf,.txt" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-secondary">Approved quote</span>
            <select
              className="w-full rounded-md border border-line bg-white px-3 py-2"
              value={quoteId}
              onChange={(event) => setQuoteId(event.target.value)}
            >
              <option value="">Auto-detect from PO / latest approved</option>
              {quotes.map((quote) => (
                <option key={quote.id} value={quote.id}>
                  {quote.quote_number} · {quote.customer_name}
                </option>
              ))}
            </select>
          </label>
          <div className="md:col-span-2">
            {error ? <Alert>{error}</Alert> : null}
            <Button className="mt-3" disabled={busy} type="submit">
              {busy ? "Matching…" : "Validate PO"}
            </Button>
          </div>
        </form>
      </Card>
      <h2 className="mt-8 font-serif text-xl">Sales orders · mock ERP</h2>
      <div className="mt-3 space-y-3">
        {orders.map((order) => (
          <Card key={order.id}>
            <div className="flex justify-between">
              <p className="font-medium">{order.so_number}</p>
              <Badge tone="ok">{order.status}</Badge>
            </div>
            <p className="text-sm text-secondary">
              {order.customer_name} · {money(order.total)}
            </p>
          </Card>
        ))}
      </div>
      <h2 className="mt-8 font-serif text-xl">Purchase orders</h2>
      <div className="mt-3 space-y-3">
        {pos.map((po) => (
          <Card key={po.id}>
            <div className="flex justify-between">
              <p className="font-medium">{po.po_number}</p>
              <Badge tone={po.status === "matched" ? "ok" : "danger"}>{po.status}</Badge>
            </div>
            <p className="mt-2 text-sm text-secondary">{po.match_summary}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
