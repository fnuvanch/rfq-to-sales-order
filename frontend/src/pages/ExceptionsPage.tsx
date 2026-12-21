import { useEffect, useState } from "react";
import { api } from "../api";
import { Alert, Badge, Button, EmptyState, PageHeader, Panel, SectionHead, TableScroll } from "../components/ui";
import type { ExceptionItem, ExceptionStatus } from "../types";
import { exceptionStatusLabel } from "../types";

function exceptionTone(status: ExceptionStatus): "danger" | "neutral" {
  switch (status) {
    case "open":
      return "danger";
    case "closed":
      return "neutral";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export default function ExceptionsPage() {
  const [items, setItems] = useState<ExceptionItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function refresh() {
    setItems(await api.exceptions());
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  async function closeItem(id: number) {
    setBusyId(id);
    setError(null);
    try {
      await api.closeException(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Close failed");
    } finally {
      setBusyId(null);
    }
  }

  const openItems = items.filter((item) => item.status === "open");
  const closedItems = items.filter((item) => item.status === "closed");

  return (
    <div>
      <PageHeader
        title="Exception queue"
        description="PO lines that fail the 3-way match against the approved quote land here. Close a row after the mismatch is reviewed."
      />
      {error ? (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Open mismatches" hint={openItems.length === 1 ? "1 item" : `${openItems.length} items`} />
        {openItems.length === 0 ? (
          <EmptyState title="No open exceptions" body="A PO with a price, quantity, or part mismatch will appear here." />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">PO</th>
                  <th className="px-5 py-2 font-medium">Reason</th>
                  <th className="px-5 py-2 font-medium">Detail</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                  <th className="px-5 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {openItems.map((item) => (
                  <tr key={item.id} className="border-t border-line align-top">
                    <td className="px-5 py-3 font-medium">{item.po_number || `PO #${item.po_id}`}</td>
                    <td className="px-5 py-3">
                      <Badge tone="danger">{item.reason_code}</Badge>
                    </td>
                    <td className="px-5 py-3 text-secondary">{item.detail}</td>
                    <td className="px-5 py-3">
                      <Badge tone={exceptionTone(item.status)}>{exceptionStatusLabel(item.status)}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <Button
                        variant="secondary"
                        disabled={busyId === item.id}
                        onClick={() => void closeItem(item.id)}
                      >
                        {busyId === item.id ? "Closing" : "Close"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>
      {closedItems.length > 0 ? (
        <Panel className="mt-6 overflow-hidden">
          <SectionHead title="Closed mismatches" hint={`${closedItems.length} closed`} />
          <TableScroll>
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">PO</th>
                  <th className="px-5 py-2 font-medium">Reason</th>
                  <th className="px-5 py-2 font-medium">Detail</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {closedItems.map((item) => (
                  <tr key={item.id} className="border-t border-line align-top">
                    <td className="px-5 py-3 font-medium">{item.po_number || `PO #${item.po_id}`}</td>
                    <td className="px-5 py-3">
                      <Badge tone="neutral">{item.reason_code}</Badge>
                    </td>
                    <td className="px-5 py-3 text-secondary">{item.detail}</td>
                    <td className="px-5 py-3">
                      <Badge tone={exceptionTone(item.status)}>{exceptionStatusLabel(item.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </Panel>
      ) : null}
    </div>
  );
}
