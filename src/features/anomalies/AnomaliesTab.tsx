import { useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { MonthData } from "@/types/payroll";
import { Panel } from "@/components/ui/Panel";
import { Select } from "@/components/ui/Select";
import { SeverityDot } from "@/components/ui/SeverityDot";
import { F_MONO, F_SANS, LINE, MUTE, SAGE } from "@/lib/constants";
import { anomalyCheck } from "@/lib/payroll/anomalies";

interface AnomaliesTabProps {
  months: MonthData;
  order: string[];
}

export function AnomaliesTab({ months, order }: AnomaliesTabProps) {
  const [month, setMonth] = useState(order[order.length - 1] || "");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<"all" | "high" | "medium" | "low">("all");
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (!month && order.length) setMonth(order[order.length - 1]);
  }, [order, month]);

  const rows = months[month];
  const flags = useMemo(() => (rows ? anomalyCheck(rows) : []), [rows]);
  const filteredFlags = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flags.filter((f) => {
      const severityOk = severity === "all" || f.issues.some((i) => i.severity === severity);
      if (!severityOk) return false;
      if (!q) return true;
      const text = `${f.id} ${f.name} ${f.dept} ${f.issues.map((i) => i.message).join(" ")}`.toLowerCase();
      return text.includes(q);
    });
  }, [flags, search, severity]);

  useEffect(() => {
    setPage(1);
  }, [month, search, severity, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredFlags.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageFlags = filteredFlags.slice(pageStart, pageStart + pageSize);

  return (
    <div>
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Select value={month} onChange={setMonth} options={order} placeholder="Select month" />
        {rows && (
          <span style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }}>
            {filteredFlags.length} record{filteredFlags.length === 1 ? "" : "s"} flagged of {rows.length}
          </span>
        )}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search employee/id/message"
          className="px-3 py-2 rounded-xl min-w-[220px]"
          style={{ border: `1px solid ${LINE}`, fontFamily: F_SANS, fontSize: 12.5 }}
        />
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as "all" | "high" | "medium" | "low")}
          className="px-3 py-2 rounded-xl"
          style={{ border: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 12 }}
        >
          <option value="all">All severity</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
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

      {!rows ? (
        <Panel style={{ padding: 32 }} className="text-center">
          <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>Upload a month in the Library tab first.</div>
        </Panel>
      ) : filteredFlags.length === 0 ? (
        <Panel style={{ padding: 32 }} className="text-center flex flex-col items-center gap-2">
          <CheckCircle2 size={22} color={SAGE} />
          <div style={{ fontFamily: F_SANS, color: SAGE, fontSize: 13.5 }}>No anomalies detected in this sheet.</div>
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          {pageFlags.map((f) => (
            <div key={f.id} style={{ borderBottom: `1px solid ${LINE}` }} className="px-4 py-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <span style={{ fontFamily: F_SANS, fontSize: 14, color: "#1C2624", fontWeight: 500 }}>{f.name}</span>
                  <span style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }} className="ml-2">
                    {f.id} &middot; {f.dept}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                {f.issues.map((iss, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <SeverityDot severity={iss.severity} />
                    <span style={{ fontFamily: F_SANS, fontSize: 12.5, color: "#4A453B" }}>{iss.message}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Panel>
      )}

      {rows && filteredFlags.length > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
          <div style={{ fontFamily: F_MONO, fontSize: 11.5, color: MUTE }}>
            Showing {pageStart + 1}-{Math.min(pageStart + pageSize, filteredFlags.length)} of {filteredFlags.length}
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
      )}
    </div>
  );
}
