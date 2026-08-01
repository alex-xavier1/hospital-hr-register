import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { ComparisonStatus, MonthData } from "@/types/payroll";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SummaryCard } from "@/components/ui/SummaryCard";
import { Select } from "@/components/ui/Select";
import { F_MONO, F_SANS, GOLD_SOFT, LINE, MUTE, RUST, SAGE, TEAL } from "@/lib/constants";
import { fmt, fmtSigned, slugify } from "@/lib/format";
import { compare } from "@/lib/payroll/reconcile";
import { exportSheetsToXlsx } from "@/lib/excel/parseWorkbook";
import { ResultRow } from "./ResultRow";

interface ReconcileTabProps {
  months: MonthData;
  order: string[];
}

const FILTERS: [ComparisonStatus | "all", string][] = [
  ["all", "All"],
  ["joiner", "Joiners"],
  ["exit", "Exits"],
  ["changed", "Changed"],
  ["unchanged", "Unchanged"],
];

export function ReconcileTab({ months, order }: ReconcileTabProps) {
  const [labelA, setLabelA] = useState(order[order.length - 2] || "");
  const [labelB, setLabelB] = useState(order[order.length - 1] || "");
  const [filter, setFilter] = useState<ComparisonStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!labelA && order.length >= 2) setLabelA(order[order.length - 2]);
    if (!labelB && order.length >= 1) setLabelB(order[order.length - 1]);
  }, [order, labelA, labelB]);

  const comparison = useMemo(() => {
    if (!months[labelA] || !months[labelB] || labelA === labelB) return null;
    return compare(months[labelA], months[labelB]);
  }, [months, labelA, labelB]);

  const filteredResults = useMemo(() => {
    if (!comparison) return [];
    const q = search.trim().toLowerCase();
    return (filter === "all" ? comparison.results : comparison.results.filter((r) => r.status === filter)).filter((r) => {
      if (!q) return true;
      const text = `${r.id} ${r.name} ${r.dept} ${r.role}`.toLowerCase();
      return text.includes(q);
    });
  }, [comparison, filter, search]);

  useEffect(() => {
    setPage(1);
  }, [labelA, labelB, filter, search, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pagedResults = filteredResults.slice(pageStart, pageStart + pageSize);

  const exportReport = () => {
    if (!comparison) return;
    const rows = comparison.results.map((r) => ({
      "Employee ID": r.id,
      Name: r.name,
      Department: r.dept,
      Designation: r.role,
      Status: r.status,
      [`${labelA} Net`]: r.a ? r.a.net : "",
      [`${labelB} Net`]: r.b ? r.b.net : "",
      "Net Change": r.deltas.net ?? (r.status === "joiner" ? r.b?.net : r.status === "exit" ? -(r.a?.net ?? 0) : 0),
    }));

    const summaryRows = [
      { Metric: "Baseline month", Value: labelA },
      { Metric: "Comparison month", Value: labelB },
      { Metric: "Headcount", Value: `${comparison.summary.totalA} -> ${comparison.summary.totalB}` },
      { Metric: "New joiners", Value: comparison.summary.joiners },
      { Metric: "Exits", Value: comparison.summary.exits },
      { Metric: "Pay changes", Value: comparison.summary.changed },
      { Metric: "Unchanged", Value: comparison.summary.unchanged },
      { Metric: `${labelA} net payroll`, Value: comparison.summary.netA },
      { Metric: `${labelB} net payroll`, Value: comparison.summary.netB },
      { Metric: "Net payroll delta", Value: comparison.summary.netB - comparison.summary.netA },
    ];

    const deptRows = comparison.deptSummary.map((d) => ({
      Department: d.dept,
      [`${labelA} Count`]: d.countA,
      [`${labelB} Count`]: d.countB,
      [`${labelA} Net`]: d.netA,
      [`${labelB} Net`]: d.netB,
      "Net Delta": d.netB - d.netA,
    }));

    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `reconcile-${slugify(labelA)}-vs-${slugify(labelB)}-${dateStamp}.xlsx`;
    exportSheetsToXlsx(
      [
        { name: "Employee Changes", rows },
        { name: "Summary", rows: summaryRows },
        { name: "Department Summary", rows: deptRows },
      ],
      fileName
    );
  };

  if (order.length < 2) {
    return (
      <Panel style={{ padding: 32 }} className="text-center">
        <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>Upload at least two months in the Library tab to compare.</div>
      </Panel>
    );
  }

  const netChangeTotal = comparison ? comparison.summary.netB - comparison.summary.netA : 0;

  return (
    <div>
      <div className="flex items-center gap-3 flex-wrap mb-6">
        <Select value={labelA} onChange={setLabelA} options={order} placeholder="Baseline month" />
        <span style={{ fontFamily: F_MONO, color: MUTE }}>vs</span>
        <Select value={labelB} onChange={setLabelB} options={order} placeholder="Comparison month" />
      </div>

      {!comparison ? (
        <Panel style={{ padding: 32 }} className="text-center">
          <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>Choose two different months to reconcile.</div>
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
            <SummaryCard label="Headcount" value={`${comparison.summary.totalA} \u2192 ${comparison.summary.totalB}`} />
            <SummaryCard label="New joiners" value={comparison.summary.joiners} tone={comparison.summary.joiners ? "up" : undefined} />
            <SummaryCard label="Exits" value={comparison.summary.exits} tone={comparison.summary.exits ? "down" : undefined} />
            <SummaryCard label="Pay changes" value={comparison.summary.changed} />
            <SummaryCard
              label="Net payroll change"
              value={fmtSigned(netChangeTotal)}
              tone={netChangeTotal > 0 ? "up" : netChangeTotal < 0 ? "down" : undefined}
              sub={`${fmt(comparison.summary.netA)} \u2192 ${fmt(comparison.summary.netB)}`}
            />
          </div>

          <Panel className="mb-8 overflow-hidden">
            <div style={{ borderBottom: `1px solid ${LINE}` }} className="px-4 py-3">
              <Eyebrow>Department-wise net payroll</Eyebrow>
            </div>
            <div className="px-4 py-2">
              {comparison.deptSummary.map((d) => {
                const delta = d.netB - d.netA;
                const max = Math.max(...comparison.deptSummary.map((x) => Math.max(x.netA, x.netB)), 1);
                return (
                  <div key={d.dept} className="grid items-center py-2.5" style={{ gridTemplateColumns: "1.2fr 2fr 1fr", borderBottom: `1px solid ${LINE}`, gap: 12 }}>
                    <div style={{ fontFamily: F_SANS, fontSize: 13, color: "#1C2624" }}>{d.dept}</div>
                    <div className="flex items-center gap-1.5">
                      <div style={{ height: 6, background: GOLD_SOFT, borderRadius: 2, width: `${(d.netA / max) * 100}%`, minWidth: 2 }} />
                      <div style={{ height: 6, background: TEAL, borderRadius: 2, width: `${(d.netB / max) * 100}%`, minWidth: 2 }} />
                    </div>
                    <div style={{ fontFamily: F_MONO, fontSize: 12.5, textAlign: "right", color: delta > 0 ? SAGE : delta < 0 ? RUST : "#9A9384" }}>
                      {fmtSigned(delta)}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
            <div className="flex gap-2 flex-wrap">
              {FILTERS.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  style={{
                    fontFamily: F_MONO,
                    fontSize: 11.5,
                    background: filter === key ? TEAL : "transparent",
                    color: filter === key ? "#FBF9F4" : "#6B655A",
                    border: `1px solid ${filter === key ? TEAL : LINE}`,
                  }}
                  className="px-3 py-1.5 rounded uppercase tracking-wide"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee/id/dept"
                className="px-3 py-2 rounded-xl min-w-[220px]"
                style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 12.5 }}
              />
              <select
                value={String(pageSize)}
                onChange={(e) => setPageSize(Number(e.target.value) || 25)}
                className="px-3 py-2 rounded-xl"
                style={{ border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 12 }}
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>Show {n}</option>
                ))}
              </select>
              <button
                onClick={exportReport}
                style={{ fontFamily: F_MONO, fontSize: 12, color: TEAL, border: `1px solid ${TEAL}` }}
                className="flex items-center gap-2 px-3.5 py-2 rounded uppercase tracking-wide"
              >
                <Download size={13} /> Export report
              </button>
            </div>
          </div>

          <Panel className="overflow-hidden">
            <div className="hidden md:block">
              <div className="overflow-x-auto">
                <div className="min-w-[900px]">
                  <div
                    className="grid px-4 py-2.5 gap-3"
                    style={{ gridTemplateColumns: "1.4fr 1fr 1fr 1fr 1fr", borderBottom: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.08em", color: MUTE }}
                  >
                    <div className="uppercase">Employee</div>
                    <div className="uppercase">Department</div>
                    <div className="uppercase">Designation</div>
                    <div className="uppercase">Status</div>
                    <div className="uppercase text-right">Net change</div>
                  </div>
                  {pagedResults.length === 0 ? (
                    <div style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="px-4 py-8 text-center">
                      No records match this filter.
                    </div>
                  ) : (
                    pagedResults.map((r) => <ResultRow key={r.id} row={r} />)
                  )}
                </div>
              </div>
            </div>

            <div className="md:hidden">
              {pagedResults.length === 0 ? (
                <div style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="px-4 py-8 text-center">
                  No records match this filter.
                </div>
              ) : (
                pagedResults.map((r) => <ResultRow key={r.id} row={r} />)
              )}
            </div>
          </Panel>

          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
            <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: MUTE }}>
              Showing {filteredResults.length ? pageStart + 1 : 0}-{Math.min(pageStart + pageSize, filteredResults.length)} of {filteredResults.length}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                style={{ fontFamily: F_MONO, fontSize: 11.5, border: `1px solid ${LINE}`, color: MUTE, opacity: safePage <= 1 ? 0.45 : 1 }}
                className="px-2.5 py-1.5 rounded uppercase tracking-wide"
              >
                Prev
              </button>
              <span style={{ fontFamily: F_MONO, fontSize: 11.5, color: MUTE }}>Page {safePage} / {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                style={{ fontFamily: F_MONO, fontSize: 11.5, border: `1px solid ${LINE}`, color: MUTE, opacity: safePage >= totalPages ? 0.45 : 1 }}
                className="px-2.5 py-1.5 rounded uppercase tracking-wide"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
