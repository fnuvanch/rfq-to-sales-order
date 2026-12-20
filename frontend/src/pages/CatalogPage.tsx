import { useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Card } from "../components/ui";
import type { NcrRecord, Part } from "../types";

export default function CatalogPage() {
  const [parts, setParts] = useState<Part[]>([]);
  const [ncrs, setNcrs] = useState<NcrRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.parts(), api.ncrs()])
      .then(([nextParts, nextNcrs]) => {
        setParts(nextParts);
        setNcrs(nextNcrs);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div>
      <h1 className="font-serif text-3xl">Canonical part catalog</h1>
      <p className="mt-2 text-sm text-secondary">
        EN-101 masters are first-class quoteable parts. QA-101 drawing numbers and QA-102 PN-* numbers resolve through aliases.
      </p>
      {error ? <p className="mt-4 text-danger">{error}</p> : null}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {parts.map((part) => (
          <Card key={part.id}>
            <div className="flex justify-between gap-2">
              <p className="font-mono text-sm">{part.part_number}</p>
              <Badge>{part.source_system}</Badge>
            </div>
            <p className="mt-1 font-medium">{part.part_name}</p>
            <p className="text-sm text-secondary">
              {part.material} · Rev {part.current_revision}
            </p>
            <p className="mt-2 text-sm text-secondary">{part.notes}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {part.aliases.map((alias) => (
                <Badge key={alias.alias} tone="warn">
                  {alias.alias} · {alias.source_system}
                </Badge>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <h2 className="mt-8 font-serif text-xl">NCR / scrap history</h2>
      <div className="mt-3 space-y-3">
        {ncrs.map((ncr) => (
          <Card key={ncr.id}>
            <div className="flex justify-between">
              <p className="font-medium">
                {ncr.ncr_number} · {ncr.part_number}
              </p>
              <Badge tone={ncr.severity === "CRITICAL" ? "danger" : "warn"}>{ncr.severity}</Badge>
            </div>
            <p className="mt-1 text-sm">{ncr.defect}</p>
            <p className="mt-2 text-sm text-secondary">{ncr.narrative}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
