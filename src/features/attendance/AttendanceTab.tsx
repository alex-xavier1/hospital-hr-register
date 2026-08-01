import { useEffect, useMemo, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SummaryCard } from "@/components/ui/SummaryCard";
import { Select } from "@/components/ui/Select";
import { F_MONO, F_SANS, GOLD, INK, LINE, MUTE, RUST, SAGE } from "@/lib/constants";
import { fmt } from "@/lib/format";
import type { MonthData, PayrollRow } from "@/types/payroll";

interface AttendanceTabProps {
  months: MonthData;
  order: string[];
}

export function AttendanceTab({ months, order }: AttendanceTabProps) {
  const [month, setMonth] = useState(order[order.length - 1] || "");
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (!month && order.length) setMonth(order[order.length - 1]);
  }, [order, month]);

  const rows: PayrollRow[] = months[month] || [];
  const hasAttendance = rows.some(
    (r) =>
      r.totalDays !== undefined ||
      r.presentDays !== undefined ||
      r.lopDays !== undefined ||
      r.paidLeave !== undefined ||
      r.casualLeave !== undefined ||
      r.otHours !== undefined ||
      r.otAmount !== undefined
  );

  const stats = useMemo(() => {
    if (!rows.length) return null;
    const withDays = rows.filter((r) => r.totalDays !== undefined && r.presentDays !== undefined);
    const totalLop = rows.reduce((s, r) => s + (r.lopDays || 0), 0);
    const totalOtHours = rows.reduce((s, r) => s + (r.otHours || 0), 0);
    const totalOtAmount = rows.reduce((s, r) => s + (r.otAmount || 0), 0);
    const avgAttendancePct = withDays.length
      ? (withDays.reduce((s, r) => s + (r.presentDays! / r.totalDays!) * 100, 0) / withDays.length).toFixed(1)
      : "\u2014";
    return { totalLop, totalOtHours, totalOtAmount, avgAttendancePct };
  }, [rows]);

  const deptOptions = useMemo(() => {
    const values = [...new Set(rows.map((r) => (r.dept || "Unassigned")).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return ["all", ...values];
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const deptOk = deptFilter === "all" || (r.dept || "Unassigned") === deptFilter;
      if (!deptOk) return false;
      if (!q) return true;
      const text = `${r.id} ${r.name} ${r.dept}`.toLowerCase();
      return text.includes(q);
    });
  }, [rows, search, deptFilter]);

  const sorted = useMemo(() => [...filteredRows].sort((a, b) => (b.lopDays || 0) - (a.lopDays || 0)), [filteredRows]);

  useEffect(() => {
    setPage(1);
  }, [month, search, deptFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageRows = sorted.slice(pageStart, pageStart + pageSize);

  if (order.length === 0) {
    return (
      <Panel style={{ padding: 32 }} className="text-center">
        <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>Upload a month in the Library tab first.</div>
      </Panel>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Select value={month} onChange={setMonth} options={order} placeholder="Select month" />
        {rows.length > 0 && (
          <span style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }}>
            {rows.length} employee{rows.length === 1 ? "" : "s"}
          </span>
        )}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search employee/id/dept"
          className="px-3 py-2 rounded-xl min-w-[220px]"
          style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 12.5 }}
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 rounded-xl"
          style={{ border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 12 }}
        >
          {deptOptions.map((d) => (
            <option key={d} value={d}>{d === "all" ? "All depts" : d}</option>
          ))}
        </select>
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
      </div>

      {!hasAttendance ? (
        <Panel style={{ padding: 32 }} className="text-center">
          <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>
            This sheet doesn&apos;t include attendance columns (Total Days / Present Days / LOP). Add them to your
            source file and re-upload to see attendance detail here.
          </div>
        </Panel>
      ) : (
        <>
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
              <SummaryCard label="Avg. attendance" value={`${stats.avgAttendancePct}%`} />
              <SummaryCard label="Total LOP days" value={stats.totalLop} tone={stats.totalLop > 0 ? "down" : undefined} />
              <SummaryCard label="Overtime hours" value={stats.totalOtHours} />
              <SummaryCard label="Overtime paid" value={fmt(stats.totalOtAmount)} />
            </div>
          )}

          <Panel className="overflow-hidden">
            <div className="hidden md:block">
              <div className="overflow-x-auto">
                <div className="min-w-[860px]">
                  <div
                    className="grid px-4 py-2.5 gap-3"
                    style={{
                      gridTemplateColumns: "1.4fr 1fr 1fr 1fr 1fr 1fr",
                      borderBottom: `1px solid ${LINE}`,
                      fontFamily: F_MONO,
                      fontSize: 10.5,
                      letterSpacing: "0.08em",
                      color: MUTE,
                    }}
                  >
                    <div className="uppercase">Employee</div>
                    <div className="uppercase">Total days</div>
                    <div className="uppercase">Present</div>
                    <div className="uppercase">LOP days</div>
                    <div className="uppercase">OT hours</div>
                    <div className="uppercase text-right">OT amount</div>
                  </div>
                  {pageRows.map((r) => {
                    const lop = r.lopDays || 0;
                    return (
                      <div
                        key={r.id}
                        style={{ borderBottom: `1px solid ${LINE}`, gridTemplateColumns: "1.4fr 1fr 1fr 1fr 1fr 1fr" }}
                        className="grid items-center px-4 py-3 gap-3"
                      >
                        <div>
                          <div style={{ fontFamily: F_SANS, fontSize: 14, color: INK }}>{r.name}</div>
                          <div style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }}>
                            {r.id} &middot; {r.dept}
                          </div>
                        </div>
                        <div style={{ fontFamily: F_MONO, fontSize: 13, color: INK }}>{r.totalDays ?? "—"}</div>
                        <div style={{ fontFamily: F_MONO, fontSize: 13, color: INK }}>{r.presentDays ?? "—"}</div>
                        <div style={{ fontFamily: F_MONO, fontSize: 13, color: lop > 5 ? RUST : lop > 0 ? GOLD : SAGE }}>
                          {lop}
                        </div>
                        <div style={{ fontFamily: F_MONO, fontSize: 13, color: INK }}>{r.otHours || 0}</div>
                        <div style={{ fontFamily: F_MONO, fontSize: 13, textAlign: "right", color: INK }}>
                          {fmt(r.otAmount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="md:hidden">
              {pageRows.map((r) => {
                const lop = r.lopDays || 0;
                return (
                  <div key={r.id} className="px-4 py-3" style={{ borderBottom: `1px solid ${LINE}` }}>
                    <div style={{ fontFamily: F_SANS, fontSize: 14, color: INK }}>{r.name}</div>
                    <div style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }} className="mb-2">
                      {r.id} &middot; {r.dept}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>Total: <span style={{ color: INK }}>{r.totalDays ?? "—"}</span></div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>Present: <span style={{ color: INK }}>{r.presentDays ?? "—"}</span></div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>LOP: <span style={{ color: lop > 5 ? RUST : lop > 0 ? GOLD : SAGE }}>{lop}</span></div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>OT Hrs: <span style={{ color: INK }}>{r.otHours || 0}</span></div>
                      <div className="col-span-2" style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>OT Amount: <span style={{ color: INK }}>{fmt(r.otAmount)}</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
            <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: MUTE }}>
              Showing {sorted.length ? pageStart + 1 : 0}-{Math.min(pageStart + pageSize, sorted.length)} of {sorted.length}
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
