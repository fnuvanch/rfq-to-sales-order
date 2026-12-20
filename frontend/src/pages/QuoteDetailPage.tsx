import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Badge, Button, Card, money, pct } from "../components/ui";
import type { Quote } from "../types";

export default function QuoteDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!id) return;
    setQuote(await api.quote(Number(id)));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [id]);

  async function changeMargin(lineId: number, value: string) {
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      setQuote(await api.adjustMargin(quote.id, lineId, Number(value) / 100));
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
    try {
      setQuote(await api.approveQuote(quote.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approve failed");
    } finally {
      setBusy(false);
    }
  }

  if (!quote) return <p className="text-secondary">Loading quote…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">{quote.quote_number}</h1>
          <p className="mt-1 text-sm text-secondary">
            {quote.customer_name} · {money(quote.total)}
          </p>
        </div>
        <div className="flex gap-2">
          <Badge tone={quote.status === "draft" ? "warn" : "ok"}>{quote.status}</Badge>
          <Button variant="secondary" onClick={() => api.downloadQuotePdf(quote.id, quote.quote_number)}>
            Export PDF
          </Button>
          {quote.status === "draft" && user?.role === "sales_manager" ? (
            <Button disabled={busy} onClick={() => void approve()}>
              Approve quote
            </Button>
          ) : null}
        </div>
      </div>
      {error ? <div className="mt-4"><Alert>{error}</Alert></div> : null}
      <p className="mt-4 text-sm text-secondary">{quote.notes}</p>
      <div className="mt-6 space-y-4">
        {quote.lines.map((line) => (
          <Card key={line.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-sm">{line.part_number} Rev {line.revision}</p>
                <p className="text-sm text-secondary">{line.description}</p>
              </div>
              <p className="font-serif text-2xl">{money(line.extended_price)}</p>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted">Material</dt>
                <dd>{money(line.material_cost)}</dd>
              </div>
              <div>
                <dt className="text-muted">Conversion</dt>
                <dd>{money(line.conversion_cost)}</dd>
              </div>
              <div>
                <dt className="text-muted">Historical unit</dt>
                <dd>{money(line.historical_unit_cost)}</dd>
              </div>
              <div>
                <dt className="text-muted">Unit price</dt>
                <dd>{money(line.unit_price)}</dd>
              </div>
              <div>
                <dt className="text-muted">Scrap rate</dt>
                <dd>{pct(line.scrap_rate)}</dd>
              </div>
              <div>
                <dt className="text-muted">NCR count</dt>
                <dd>{line.ncr_count}</dd>
              </div>
              <div>
                <dt className="text-muted">Risk buffer</dt>
                <dd>{pct(line.risk_buffer_pct)}</dd>
              </div>
              <div>
                <dt className="text-muted">Qty</dt>
                <dd>{line.quantity}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-secondary">{line.risk_reason}</p>
            {quote.status === "draft" ? (
              <label className="mt-4 block text-sm">
                Margin %
                <input
                  className="ml-2 w-24 rounded-md border border-line px-2 py-1"
                  type="number"
                  min={12}
                  max={80}
                  defaultValue={Math.round(line.margin_pct * 1000) / 10}
                  disabled={busy}
                  onBlur={(event) => void changeMargin(line.id, event.target.value)}
                />
              </label>
            ) : (
              <p className="mt-3 text-sm">Margin {pct(line.margin_pct)}</p>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
