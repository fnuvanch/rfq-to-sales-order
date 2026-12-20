import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Badge, Card } from "../components/ui";
import type { Dashboard } from "../types";

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.dashboard().then(setData).catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <p className="text-danger">{error}</p>;
  if (!data) return <p className="text-secondary">Loading desk…</p>;

  const cards = [
    { label: "RFQs", value: data.rfq_count, to: "/rfqs" },
    { label: "Draft quotes", value: data.draft_quotes, to: "/quotes" },
    { label: "Approved quotes", value: data.approved_quotes, to: "/quotes" },
    { label: "Open exceptions", value: data.open_exceptions, to: "/exceptions" },
    { label: "Sales orders", value: data.sales_orders, to: "/orders" },
  ];

  return (
    <div>
      <h1 className="font-serif text-3xl text-ink">Sales desk</h1>
      <p className="mt-2 text-sm text-secondary">
        Quote-to-order for Plant 04 hardware. Sibling adapters stay offline unless EN-101, QA-101, or QA-102 URLs are set.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <Link key={card.label} to={card.to}>
            <Card>
              <p className="text-xs uppercase tracking-wide text-muted">{card.label}</p>
              <p className="mt-2 font-serif text-3xl">{card.value}</p>
            </Card>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-serif text-xl">High scrap / NCR parts</h2>
          <p className="mt-1 text-sm text-secondary">These families pick up a pricing risk buffer.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {data.high_risk_parts.map((part) => (
              <Badge key={part} tone="warn">
                {part}
              </Badge>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="font-serif text-xl">Sibling suite</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {Object.entries(data.sibling_status).map(([name, status]) => (
              <li key={name} className="flex items-center justify-between">
                <span>{name}</span>
                <Badge tone={status.reachable ? "ok" : "neutral"}>{status.mode}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
