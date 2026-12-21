import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Alert, Badge, Button, EmptyState, FileField, PageHeader, Panel, SectionHead, TableScroll } from "../components/ui";
import type { Quote, Rfq, RfqStatus } from "../types";
import { rfqStatusLabel } from "../types";

function rfqTone(status: RfqStatus): "ok" | "neutral" {
  switch (status) {
    case "quoted":
      return "ok";
    case "parsed":
      return "neutral";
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

  async function refresh() {
    const [nextRfqs, nextQuotes] = await Promise.all([api.rfqs(), api.quotes()]);
    setRfqs(nextRfqs);
    setQuotes(nextQuotes);
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!email) {
      setError("Choose an RFQ email file.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const rfq = await api.ingestRfq(email, bom);
      await refresh();
      const quote = await api.createQuote(rfq.id);
      navigate(`/quotes/${quote.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ingest failed");
    } finally {
      setBusy(false);
    }
  }

  async function draftQuote(rfqId: number) {
    setDraftingId(rfqId);
    setError(null);
    try {
      const quote = await api.createQuote(rfqId);
      navigate(`/quotes/${quote.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Draft quote failed");
    } finally {
      setDraftingId(null);
    }
  }

  function quoteForRfq(rfqId: number): Quote | undefined {
    return quotes.find((quote) => quote.rfq_id === rfqId);
  }

  return (
    <div>
      <PageHeader
        title="RFQ ingest"
        description="Upload a customer email and an optional BOM CSV or Excel. Sample files are in samples/."
      />
      <Panel className="mt-6 p-5">
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <FileField label="RFQ email (.txt or .eml)" accept=".txt,.eml" file={email} onFile={setEmail} />
          <FileField label="BOM CSV or Excel" accept=".csv,.xlsx,.xls" file={bom} onFile={setBom} />
          <div className="md:col-span-2">
            {error ? <Alert>{error}</Alert> : null}
            <Button className="mt-3" disabled={busy} type="submit">
              {busy ? "Parsing and pricing" : "Parse RFQ and draft quote"}
            </Button>
          </div>
        </form>
      </Panel>
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Ingested RFQs" hint={`${rfqs.length} on file`} />
        {rfqs.length === 0 ? (
          <EmptyState
            title="No RFQs yet"
            body="Upload rfq_northstar_aero.txt and bom_northstar.csv to draft the first quote."
          />
        ) : (
          <div className="divide-y divide-line">
            {rfqs.map((rfq) => {
              const linked = quoteForRfq(rfq.id);
              return (
                <div key={rfq.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{rfq.rfq_number}</p>
                      <p className="text-sm text-secondary">
                        {rfq.customer_name} · due {rfq.due_date || "unspecified"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={rfqTone(rfq.status)}>{rfqStatusLabel(rfq.status)}</Badge>
                      {rfq.status === "parsed" ? (
                        <Button
                          variant="secondary"
                          disabled={draftingId === rfq.id}
                          onClick={() => void draftQuote(rfq.id)}
                        >
                          {draftingId === rfq.id ? "Drafting" : "Draft quote"}
                        </Button>
                      ) : null}
                      {rfq.status === "quoted" && linked ? (
                        <Link className="text-sm font-medium text-accent hover:underline" to={`/quotes/${linked.id}`}>
                          Open {linked.quote_number}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  <TableScroll>
                    <table className="mt-3 w-full min-w-[560px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide text-muted">
                        <tr>
                          <th className="py-1 font-medium">Part</th>
                          <th className="font-medium">Rev</th>
                          <th className="font-medium">Material</th>
                          <th className="font-medium">Qty</th>
                          <th className="font-medium">Due</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rfq.lines.map((line) => (
                          <tr key={line.id} className="border-t border-line">
                            <td className="py-2 font-mono">{line.canonical_part_number || line.raw_part_number}</td>
                            <td>{line.revision}</td>
                            <td>{line.material}</td>
                            <td className="tabular">{line.quantity}</td>
                            <td>{line.due_date}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableScroll>
                  {rfq.parse_notes ? <p className="mt-2 text-sm text-secondary">{rfq.parse_notes}</p> : null}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
      <p className="mt-4 text-sm text-secondary">
        After ingest, the desk opens the draft quote. Review it under{" "}
        <Link className="text-accent hover:underline" to="/quotes">
          Quotes
        </Link>
        .
      </p>
    </div>
  );
}
