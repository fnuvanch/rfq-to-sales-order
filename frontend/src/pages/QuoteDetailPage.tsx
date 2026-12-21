import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Badge, Button, PageHeader, Panel, SectionHead, money, pct } from "../components/ui";
import type { Quote, QuoteStatus } from "../types";
import { quoteStatusLabel } from "../types";

function toneFor(status: QuoteStatus): "ok" | "warn" {
  switch (status) {
    case "approved":
    case "ordered":
      return "ok";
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
  const { user } = useAuth();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  async function load() {
    if (!id) return;
    setQuote(await api.quote(Number(id)));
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

  function closePreview() {
    setPreviewUrl(null);
  }

  if (error && !quote) return <p className="text-danger">{error}</p>;
  if (!quote) return <p className="text-secondary">Loading quote</p>;

  return (
    <div>
      <p className="text-sm text-secondary">
        <Link className="hover:text-ink" to="/quotes">
          Quotes
        </Link>
        <span className="mx-2">/</span>
        {quote.quote_number}
      </p>
      <div className="mt-3">
        <PageHeader
          title={quote.quote_number}
          description={`${quote.customer_name} · ${money(quote.total)}`}
          actions={
            <>
              <Badge tone={toneFor(quote.status)}>{quoteStatusLabel(quote.status)}</Badge>
              <Button variant="secondary" disabled={busy} onClick={() => void previewPdf()}>
                Preview PDF
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  void api.downloadQuotePdf(quote.id, quote.quote_number).catch((err: Error) => setError(err.message));
                }}
              >
                Export PDF
              </Button>
              {quote.status === "draft" && user?.role === "sales_manager" ? (
                <Button disabled={busy} onClick={() => void approve()}>
                  Approve quote
                </Button>
              ) : null}
            </>
          }
        />
      </div>
      {error ? (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {previewUrl ? (
        <Panel className="mt-6 overflow-hidden">
          <SectionHead title="Quote PDF" hint={quote.quote_number} />
          <div className="flex justify-end border-b border-line px-5 py-3">
            <Button variant="secondary" onClick={closePreview}>
              Close preview
            </Button>
          </div>
          <iframe title={`${quote.quote_number} PDF preview`} src={previewUrl} className="h-[720px] w-full bg-raised" />
        </Panel>
      ) : null}
      {quote.notes && quote.status === "draft" ? <p className="mt-4 text-sm text-secondary">{quote.notes}</p> : null}
      {quote.status === "draft" && user?.role !== "sales_manager" ? (
        <p className="mt-3 text-sm text-secondary">A sales manager must approve this draft before PO match.</p>
      ) : null}
      <div className="mt-6 space-y-4">
        {quote.lines.map((line) => (
          <Panel key={line.id} className="overflow-hidden">
            <SectionHead title={`${line.part_number} Rev ${line.revision}`} hint={`${line.quantity} pcs`} />
            <div className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-secondary">{line.description}</p>
                  <p className="mt-1 text-sm text-muted">{line.material}</p>
                </div>
                <p className="font-mono text-2xl tabular">{money(line.extended_price)}</p>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="micro">Material</dt>
                  <dd className="mt-1 font-mono tabular">{money(line.material_cost)}</dd>
                </div>
                <div>
                  <dt className="micro">Conversion</dt>
                  <dd className="mt-1 font-mono tabular">{money(line.conversion_cost)}</dd>
                </div>
                <div>
                  <dt className="micro">Historical unit</dt>
                  <dd className="mt-1 font-mono tabular">{money(line.historical_unit_cost)}</dd>
                </div>
                <div>
                  <dt className="micro">Unit price</dt>
                  <dd className="mt-1 font-mono tabular">{money(line.unit_price)}</dd>
                </div>
                <div>
                  <dt className="micro">Scrap rate</dt>
                  <dd className="mt-1 font-mono tabular">{pct(line.scrap_rate)}</dd>
                </div>
                <div>
                  <dt className="micro">NCR count</dt>
                  <dd className="mt-1 font-mono tabular">{line.ncr_count}</dd>
                </div>
                <div>
                  <dt className="micro">Risk buffer</dt>
                  <dd className="mt-1 font-mono tabular">{pct(line.risk_buffer_pct)}</dd>
                </div>
                <div>
                  <dt className="micro">Qty</dt>
                  <dd className="mt-1 font-mono tabular">{line.quantity}</dd>
                </div>
              </dl>
              <p className="mt-3 text-sm text-secondary">{line.risk_reason}</p>
              {line.sibling_context ? <p className="mt-1 text-sm text-muted">{line.sibling_context}</p> : null}
              {quote.status === "draft" ? (
                <label className="mt-4 flex items-center gap-2 text-sm">
                  Margin %
                  <input
                    key={`${line.id}-${line.margin_pct}`}
                    className="h-10 w-24 rounded-control border border-line px-2 font-mono tabular"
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
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
