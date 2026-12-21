import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Badge, PageHeader, Panel, SectionHead } from "../components/ui";
import type { Dashboard } from "../types";

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.dashboard().then(setData).catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <p className="text-danger">{error}</p>;
  if (!data) return <p className="text-secondary">Loading desk</p>;

  const rows = [
    { label: "RFQs", value: data.rfq_count, to: "/rfqs", note: "Ingested customer requests" },
    { label: "Draft quotes", value: data.draft_quotes, to: "/quotes", note: "Waiting on margin or approval" },
    { label: "Approved quotes", value: data.approved_quotes, to: "/quotes", note: "Ready for PO match or already ordered" },
    { label: "Open exceptions", value: data.open_exceptions, to: "/exceptions", note: "PO lines that failed the 3-way match" },
    { label: "Sales orders", value: data.sales_orders, to: "/orders", note: "Written to the mock ERP table" },
  ];

  return (
    <div>
      <PageHeader
        title="Sales desk"
        description="Plant 04 quote to order. Sibling adapters stay on local seed unless EN-101, QA-101, or QA-102 URLs are set."
      />
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Desk counts" hint="Open a row to work that queue" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-2 font-medium">Queue</th>
                <th className="px-5 py-2 font-medium">Count</th>
                <th className="px-5 py-2 font-medium">What it holds</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <td className="px-5 py-3">
                    <Link className="font-medium text-ink hover:text-accent" to={row.to}>
                      {row.label}
                    </Link>
                  </td>
                  <td className="px-5 py-3 font-mono tabular">{row.value}</td>
                  <td className="px-5 py-3 text-secondary">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel>
          <SectionHead title="High scrap and NCR parts" hint="Pricing adds a risk buffer" />
          <div className="flex flex-wrap gap-2 px-5 py-4">
            {data.high_risk_parts.map((part) => (
              <Badge key={part} tone="warn">
                {part}
              </Badge>
            ))}
          </div>
        </Panel>
        <Panel>
          <SectionHead title="Sibling suite" hint="Fail open to local seed" />
          <ul className="divide-y divide-line">
            {Object.entries(data.sibling_status).map(([name, status]) => (
              <li key={name} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>{name}</span>
                <Badge tone={status.reachable ? "ok" : "neutral"}>{status.mode}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
