import { useEffect, useState } from "react";
import { api } from "../api";
import { Badge, EmptyState, PageHeader, Panel, SectionHead } from "../components/ui";
import type { ExceptionItem } from "../types";
import { exceptionStatusLabel } from "../types";

export default function ExceptionsPage() {
  const [items, setItems] = useState<ExceptionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.exceptions().then(setItems).catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div>
      <PageHeader
        title="Exception queue"
        description="PO lines that fail the 3-way match against the approved quote land here."
      />
      {error ? <p className="mt-4 text-danger">{error}</p> : null}
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Open mismatches" hint={items.length === 1 ? "1 item" : `${items.length} items`} />
        {items.length === 0 ? (
          <EmptyState title="No exceptions" body="A PO with a price, quantity, or part mismatch will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">PO</th>
                  <th className="px-5 py-2 font-medium">Reason</th>
                  <th className="px-5 py-2 font-medium">Detail</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-line align-top">
                    <td className="px-5 py-3 font-medium">{item.po_number || `PO #${item.po_id}`}</td>
                    <td className="px-5 py-3">
                      <Badge tone="danger">{item.reason_code}</Badge>
                    </td>
                    <td className="px-5 py-3 text-secondary">{item.detail}</td>
                    <td className="px-5 py-3 text-secondary">{exceptionStatusLabel(item.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
