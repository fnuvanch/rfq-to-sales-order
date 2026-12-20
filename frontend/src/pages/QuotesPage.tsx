import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Badge, Card, money } from "../components/ui";
import type { Quote, QuoteStatus } from "../types";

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
      <h1 className="font-serif text-3xl">Quotes</h1>
      <p className="mt-2 text-sm text-secondary">Drafts stay editable until a sales manager approves them.</p>
      {error ? <p className="mt-4 text-danger">{error}</p> : null}
      <div className="mt-6 space-y-3">
        {quotes.map((quote) => (
          <Link key={quote.id} to={`/quotes/${quote.id}`}>
            <Card className="mb-3 hover:border-accent">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{quote.quote_number}</p>
                  <p className="text-sm text-secondary">{quote.customer_name}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm">{money(quote.total)}</span>
                  <Badge tone={toneFor(quote.status)}>{quote.status}</Badge>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
