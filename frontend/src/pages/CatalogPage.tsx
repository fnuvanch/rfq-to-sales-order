import { useEffect, useState } from "react";
import { api } from "../api";
import { Badge, EmptyState, PageHeader, Panel, SectionHead, TableScroll } from "../components/ui";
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
      <PageHeader
        title="Part catalog"
        description="EN-101 masters are quoteable parts. QA-101 drawing numbers and QA-102 PN-* numbers resolve through aliases."
      />
      {error ? <p className="mt-4 text-danger">{error}</p> : null}
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="Canonical parts" hint={`${parts.length} masters`} />
        {parts.length === 0 ? (
          <EmptyState title="Catalog empty" body="Seed data loads canonical parts when the backend starts." />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">Part</th>
                  <th className="px-5 py-2 font-medium">Name</th>
                  <th className="px-5 py-2 font-medium">Material</th>
                  <th className="px-5 py-2 font-medium">Rev</th>
                  <th className="px-5 py-2 font-medium">Aliases</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((part) => (
                  <tr key={part.id} className="border-t border-line align-top">
                    <td className="px-5 py-3 font-mono">{part.part_number}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium">{part.part_name}</p>
                      <p className="mt-1 text-xs text-muted">{part.source_system}</p>
                    </td>
                    <td className="px-5 py-3 text-secondary">{part.material}</td>
                    <td className="px-5 py-3">{part.current_revision}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {part.aliases.length === 0 ? <span className="text-muted">None</span> : null}
                        {part.aliases.map((alias) => (
                          <Badge key={alias.alias} tone="warn">
                            {alias.alias} · {alias.source_system}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>
      <Panel className="mt-6 overflow-hidden">
        <SectionHead title="NCR and scrap history" hint={`${ncrs.length} records`} />
        {ncrs.length === 0 ? (
          <EmptyState title="No NCR records" body="Seeded scrap history appears here after backend start." />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">NCR</th>
                  <th className="px-5 py-2 font-medium">Part</th>
                  <th className="px-5 py-2 font-medium">Defect</th>
                  <th className="px-5 py-2 font-medium">Scrap</th>
                  <th className="px-5 py-2 font-medium">Severity</th>
                </tr>
              </thead>
              <tbody>
                {ncrs.map((ncr) => (
                  <tr key={ncr.id} className="border-t border-line align-top">
                    <td className="px-5 py-3 font-medium">{ncr.ncr_number}</td>
                    <td className="px-5 py-3 font-mono">{ncr.part_number}</td>
                    <td className="px-5 py-3">
                      <p>{ncr.defect}</p>
                      <p className="mt-1 text-secondary">{ncr.narrative}</p>
                    </td>
                    <td className="px-5 py-3 tabular">
                      {ncr.scrap_qty} / {ncr.lot_qty}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={ncr.severity === "CRITICAL" ? "danger" : "warn"}>{ncr.severity}</Badge>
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
