import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Badge, EmptyState, PageHeader, Panel, SectionHead, TableScroll, money } from "../components/ui";
import type { Quote, QuoteStatus } from "../types";
import { quoteStatusLabel } from "../types";

function toneFor(status: QuoteStatus): "ok" | "warn" | "neutral" {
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

export default function QuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.quotes().then(setQuotes).catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div>
      <PageHeader title="Quotes" description="Drafts stay editable until a sales manager approves them." />
      {error ? <p className="mt-4 text-danger">{error}</p> : null}
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Quote register" hint={`${quotes.length} quotes`} />
        {quotes.length === 0 ? (
          <EmptyState
            title="No quotes yet"
            body="Ingest an RFQ to draft a priced quote."
            action={
              <Link className="text-sm font-medium text-accent hover:underline" to="/rfqs">
                Open RFQ ingest
              </Link>
            }
          />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">Quote</th>
                  <th className="px-5 py-2 font-medium">Customer</th>
                  <th className="px-5 py-2 font-medium">Total</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((quote) => (
                  <tr key={quote.id} className="border-t border-line">
                    <td className="px-5 py-3">
                      <Link className="font-medium text-ink hover:text-accent" to={`/quotes/${quote.id}`}>
                        {quote.quote_number}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-secondary">{quote.customer_name}</td>
                    <td className="px-5 py-3 font-mono tabular">{money(quote.total)}</td>
                    <td className="px-5 py-3">
                      <Badge tone={toneFor(quote.status)}>{quoteStatusLabel(quote.status)}</Badge>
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
