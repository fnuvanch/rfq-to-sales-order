import { useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Card } from "../components/ui";
import type { ExceptionItem } from "../types";

export default function ExceptionsPage() {
  const [items, setItems] = useState<ExceptionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.exceptions().then(setItems).catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div>
      <h1 className="font-serif text-3xl">Exception queue</h1>
      <p className="mt-2 text-sm text-secondary">PO lines that fail the 3-way match against the approved quote land here.</p>
      {error ? <p className="mt-4 text-danger">{error}</p> : null}
      <div className="mt-6 space-y-3">
        {items.length === 0 ? <p className="text-sm text-secondary">No exceptions yet.</p> : null}
        {items.map((item) => (
          <Card key={item.id}>
            <div className="flex justify-between">
              <p className="font-medium">{item.po_number || `PO #${item.po_id}`}</p>
              <Badge tone="danger">{item.reason_code}</Badge>
            </div>
            <p className="mt-2 text-sm text-secondary">{item.detail}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
