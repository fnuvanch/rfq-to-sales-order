import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Alert, Badge, Button, Card } from "../components/ui";
import type { Rfq } from "../types";

export default function RfqPage() {
  const navigate = useNavigate();
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [email, setEmail] = useState<File | null>(null);
  const [bom, setBom] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setRfqs(await api.rfqs());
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

  return (
    <div>
      <h1 className="font-serif text-3xl">RFQ ingestion</h1>
      <p className="mt-2 text-sm text-secondary">
        Upload a mock customer email and an optional BOM CSV or Excel. Sample files live in <span className="font-mono">samples/</span>.
      </p>
      <Card className="mt-6">
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-secondary">RFQ email (.txt or .eml)</span>
            <input type="file" accept=".txt,.eml" onChange={(event) => setEmail(event.target.files?.[0] ?? null)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-secondary">BOM CSV or Excel</span>
            <input type="file" accept=".csv,.xlsx,.xls" onChange={(event) => setBom(event.target.files?.[0] ?? null)} />
          </label>
          <div className="md:col-span-2">
            {error ? <Alert>{error}</Alert> : null}
            <Button className="mt-3" disabled={busy} type="submit">
              {busy ? "Parsing and pricing…" : "Parse RFQ and draft quote"}
            </Button>
          </div>
        </form>
      </Card>
      <div className="mt-6 space-y-4">
        {rfqs.map((rfq) => (
          <Card key={rfq.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{rfq.rfq_number}</p>
                <p className="text-sm text-secondary">
                  {rfq.customer_name} · due {rfq.due_date || "unspecified"}
                </p>
              </div>
              <Badge>{rfq.status}</Badge>
            </div>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="text-xs uppercase text-muted">
                <tr>
                  <th className="py-1">Part</th>
                  <th>Rev</th>
                  <th>Material</th>
                  <th>Qty</th>
                  <th>Due</th>
                </tr>
              </thead>
              <tbody>
                {rfq.lines.map((line) => (
                  <tr key={line.id} className="border-t border-line">
                    <td className="py-2 font-mono">{line.canonical_part_number || line.raw_part_number}</td>
                    <td>{line.revision}</td>
                    <td>{line.material}</td>
                    <td>{line.quantity}</td>
                    <td>{line.due_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}
      </div>
    </div>
  );
}
