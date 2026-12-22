import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilePlus2 } from "lucide-react";
import { api } from "../api";
import {
  Alert,
  Badge,
  Button,
  Callout,
  CopyButton,
  EmptyState,
  KpiCard,
  PageHeader,
  Panel,
  PlainEnglishFilterBar,
  ProvenanceTag,
  SectionHead,
  TableScroll,
  parsePlainEnglishQuery,
  pct,
  type ActiveFilterChip,
} from "../components/ui";
import type { NcrRecord, Part } from "../types";

export default function CatalogPage() {
  const navigate = useNavigate();
  const [parts, setParts] = useState<Part[]>([]);
  const [ncrs, setNcrs] = useState<NcrRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [chips, setChips] = useState<ActiveFilterChip[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([api.parts(), api.ncrs()])
      .then(([nextParts, nextNcrs]) => {
        setParts(nextParts);
        setNcrs(nextNcrs);
        if (nextParts.length > 0) setSelectedPartId(nextParts[0].id);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function applyQuery(raw: string) {
    const parsed = parsePlainEnglishQuery(raw);
    setChips((prev) => {
      const existing = new Set(prev.map((c) => c.id));
      return [...prev, ...parsed.filter((c) => !existing.has(c.id))];
    });
  }

  const ncrsByPart = useMemo(() => {
    const map = new Map<string, NcrRecord[]>();
    for (const ncr of ncrs) {
      const list = map.get(ncr.part_number) ?? [];
      list.push(ncr);
      map.set(ncr.part_number, list);
    }
    return map;
  }, [ncrs]);

  const filteredParts = useMemo(() => {
    return parts.filter((part) => {
      const partNcrs = ncrsByPart.get(part.part_number) ?? [];
      const isExotic = /titanium|inconel/i.test(part.material_family);
      const isHighRisk = isExotic || partNcrs.length > 0;

      for (const chip of chips) {
        if (chip.kind === "risk" && !isHighRisk) return false;
        if (chip.kind === "material" && !part.material.toLowerCase().includes(chip.value) && !part.material_family.toLowerCase().includes(chip.value)) {
          return false;
        }
        if (chip.kind === "text") {
          const hay = `${part.part_number} ${part.part_name} ${part.material} ${part.aliases.map((a) => a.alias).join(" ")}`.toLowerCase();
          if (!hay.includes(chip.value)) return false;
        }
      }
      return true;
    });
  }, [parts, ncrsByPart, chips]);

  const selectedPart =
    filteredParts.find((p) => p.id === selectedPartId) ?? filteredParts[0] ?? null;
  const selectedNcrs = selectedPart ? ncrsByPart.get(selectedPart.part_number) ?? [] : [];

  const aliasCount = parts.reduce((sum, p) => sum + p.aliases.length, 0);
  const highRiskCount = parts.filter((p) => {
    const pNcrs = ncrsByPart.get(p.part_number) ?? [];
    return /titanium|inconel/i.test(p.material_family) || pNcrs.length > 0;
  }).length;

  const selectedLot = selectedNcrs.reduce((s, n) => s + n.lot_qty, 0);
  const selectedScrap = selectedNcrs.reduce((s, n) => s + n.scrap_qty, 0);
  const selectedScrapRate = selectedLot > 0 ? selectedScrap / selectedLot : 0;
  const selectedIsExotic = selectedPart ? /titanium|inconel/i.test(selectedPart.material_family) : false;
  const selectedBufferPct =
    selectedScrapRate >= 0.08 || selectedNcrs.length >= 2
      ? 0.12
      : selectedIsExotic || selectedScrapRate >= 0.04
        ? 0.08
        : selectedNcrs.length > 0
          ? 0.04
          : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Canonical Part Catalog & NCR Ledger"
        description="EN-101 part masters serve as quoteable catalog records. QA-101 drawings and QA-102 PN-* aliases resolve automatically during RFQ ingest."
        actions={
          <Button onClick={() => navigate("/rfqs")}>
            <FilePlus2 size={14} aria-hidden="true" />
            Ingest RFQ
          </Button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        {/* Zone B */}
        <div className="min-w-0 flex-1 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Canonical Parts"
              value={parts.length}
              subtext="Quoteable EN-101 masters"
            />
            <KpiCard
              label="Suite Aliases"
              value={aliasCount}
              subtext="QA-101 & QA-102 mappings"
            />
            <KpiCard
              label="Seeded NCR Records"
              value={ncrs.length}
              subtext="Scrap signals fed to pricing"
              tone={ncrs.length > 0 ? "warn" : "default"}
            />
            <KpiCard
              label="High-Risk Parts"
              value={highRiskCount}
              subtext="Auto-buffered 8%–12%"
              tone="warn"
            />
          </div>

          <PlainEnglishFilterBar
            placeholder="Edit this view in plain English (e.g. 'titanium', 'inconel', 'high risk', 'PN-7310')..."
            suggestions={["high risk", "titanium", "inconel", "aluminum"]}
            chips={chips}
            onApplyQuery={applyQuery}
            onRemoveChip={(id) => setChips((prev) => prev.filter((c) => c.id !== id))}
            onClearAll={() => setChips([])}
          />

          {/* Selectable Canonical Parts Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="Canonical Part Masters"
              provenance="FROM EN-101 CATALOG"
              hint={`${filteredParts.length} shown · click a row to inspect`}
            />
            {filteredParts.length === 0 ? (
              <EmptyState
                title="No parts match this filter"
                body="Clear filters to inspect the seeded canonical catalog."
              />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">Part</th>
                      <th className="micro-label px-4 py-2.5">Name &amp; Source</th>
                      <th className="micro-label px-4 py-2.5">Material</th>
                      <th className="micro-label px-4 py-2.5">Aliases</th>
                      <th className="micro-label px-4 py-2.5 text-right">NCRs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredParts.map((part) => {
                      const isSelected = selectedPart?.id === part.id;
                      const partNcrs = ncrsByPart.get(part.part_number) ?? [];
                      return (
                        <tr
                          key={part.id}
                          tabIndex={0}
                          aria-selected={isSelected}
                          onClick={() => setSelectedPartId(part.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedPartId(part.id);
                            }
                          }}
                          className={`t-focus cursor-pointer align-top transition-colors ${
                            isSelected
                              ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                              : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-mono-num text-xs font-semibold text-slate-900">
                              {part.part_number}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">Rev {part.current_revision}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-medium text-slate-900">{part.part_name}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{part.source_system}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">{part.material}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {part.aliases.length === 0 ? (
                                <span className="text-xs text-slate-400">Canonical only</span>
                              ) : (
                                part.aliases.map((alias) => (
                                  <Badge key={alias.alias} tone="info">
                                    {alias.alias}
                                  </Badge>
                                ))
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-slate-800">
                            {partNcrs.length > 0 ? (
                              <Badge tone="warn">{partNcrs.length}</Badge>
                            ) : (
                              "0"
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            )}
          </Panel>

          {/* NCR & Scrap History Table */}
          <Panel className="overflow-hidden">
            <SectionHead
              title="NCR & Scrap History"
              provenance="FROM QA-102 NCR LEDGER"
              hint={`${ncrs.length} seeded records`}
            />
            {ncrs.length === 0 ? (
              <EmptyState title="No NCR records" body="Seeded scrap history loads on backend startup." />
            ) : (
              <TableScroll>
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th className="micro-label px-4 py-2.5">NCR</th>
                      <th className="micro-label px-4 py-2.5">Part</th>
                      <th className="micro-label px-4 py-2.5">Defect &amp; Narrative</th>
                      <th className="micro-label px-4 py-2.5 text-right">Scrap / Lot</th>
                      <th className="micro-label px-4 py-2.5">Severity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ncrs.map((ncr) => (
                      <tr key={ncr.id} className="align-top hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono-num text-xs font-semibold text-slate-900">
                          {ncr.ncr_number}
                        </td>
                        <td className="px-4 py-3 font-mono-num text-xs text-slate-800">
                          {ncr.part_number}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-slate-900">{ncr.defect}</p>
                          <p className="mt-0.5 text-slate-600">{ncr.narrative}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs text-slate-800">
                          {ncr.scrap_qty} / {ncr.lot_qty}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={ncr.severity === "CRITICAL" ? "danger" : "warn"} dot>
                            {ncr.severity}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            )}
          </Panel>
        </div>

        {/* Zone C: Selected Part Crosswalk & Risk Inspector */}
        <aside className="w-full shrink-0 space-y-4 xl:w-[380px]">
          {selectedPart ? (
            <div key={selectedPart.id} className="t-panel-swap space-y-4">
              <Panel className="overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ProvenanceTag source="FROM EN-101 CATALOG" />
                      {selectedNcrs.length > 0 ? <ProvenanceTag source="FROM QA-102 NCR" /> : null}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <h3 className="font-mono-num text-base font-bold text-slate-900">
                        {selectedPart.part_number}
                      </h3>
                      <CopyButton value={selectedPart.part_number} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{selectedPart.part_name}</p>
                  </div>
                  <Badge tone={selectedBufferPct >= 0.08 ? "warn" : "ok"} dot>
                    {selectedBufferPct > 0 ? `+${pct(selectedBufferPct)} risk` : "Nominal"}
                  </Badge>
                </div>

                <div className="space-y-4 px-4 py-4">
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="micro-label">Material</dt>
                      <dd className="mt-1 font-medium text-slate-900">{selectedPart.material}</dd>
                    </div>
                    <div>
                      <dt className="micro-label">Current rev</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-slate-900">
                        Rev {selectedPart.current_revision}
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Blank weight</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-slate-900">
                        {selectedPart.blank_weight_lb} lb
                      </dd>
                    </div>
                    <div>
                      <dt className="micro-label">Routing hours</dt>
                      <dd className="mt-1 font-mono-num font-semibold text-slate-900">
                        {selectedPart.routing_hours} hrs
                      </dd>
                    </div>
                  </dl>

                  {selectedPart.aliases.length > 0 ? (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="micro-label">Cross-module aliases</p>
                      <ul className="mt-2 space-y-1.5">
                        {selectedPart.aliases.map((alias) => (
                          <li
                            key={alias.alias}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-mono-num font-semibold text-slate-900">
                              {alias.alias}
                            </span>
                            <span className="text-[11px] text-slate-500">{alias.source_system}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <Callout
                    title="AI Pricing Buffer Rule"
                    tone={selectedBufferPct >= 0.08 ? "amber" : "emerald"}
                  >
                    {selectedBufferPct >= 0.08
                      ? `Pricing automatically adds a +${pct(selectedBufferPct)} scrap/process buffer (${selectedNcrs.length} NCRs, ${pct(selectedScrapRate)} historical scrap${selectedIsExotic ? ", exotic alloy floor" : ""}).`
                      : "Standard routing with clean lot history. Eligible for base tier margin pricing without a scrap surcharge."}
                  </Callout>

                  {selectedNcrs.length > 0 ? (
                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      <p className="micro-label">Linked NCR narratives</p>
                      {selectedNcrs.map((ncr) => (
                        <div key={ncr.id} className="border-l-2 border-amber-300 pl-2.5 text-xs">
                          <p className="font-mono-num font-semibold text-slate-900">
                            {ncr.ncr_number} · {ncr.defect}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                            {ncr.narrative}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </Panel>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
