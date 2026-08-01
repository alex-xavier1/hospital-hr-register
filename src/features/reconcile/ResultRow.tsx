import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { ComparisonRow } from "@/types/payroll";
import { COMPONENT_KEYS } from "@/types/payroll";
import { F_MONO, F_SANS, GOLD, INK, LINE, PAPER, RUST, SAGE } from "@/lib/constants";
import { fmt, fmtSigned } from "@/lib/format";
import { StatusBadge } from "@/components/ui/StatusBadge";

const COMPONENT_LABELS: Record<string, string> = {
  basic: "Basic",
  hra: "HRA",
  da: "DA",
  allow: "Allowances",
  gross: "Gross",
  deductions: "Deductions",
  net: "Net Salary",
};

export function ResultRow({ row }: { row: ComparisonRow }) {
  const [open, setOpen] = useState(false);
  const netDelta = row.deltas.net || 0;
  const canExpand = row.status === "changed";

  return (
    <div style={{ borderBottom: `1px solid ${LINE}` }}>
      <div className="hidden md:grid items-center px-4 py-3 gap-3" style={{ gridTemplateColumns: "1.4fr 1fr 1fr 1fr 1fr", cursor: canExpand ? "pointer" : "default" }} onClick={() => canExpand && setOpen((o) => !o)}>
        <div className="flex items-center gap-2">
          {canExpand ? (
            open ? <ChevronDown size={14} color="#9A9384" /> : <ChevronRight size={14} color="#9A9384" />
          ) : (
            <span style={{ width: 14 }} />
          )}
          <div>
            <div style={{ fontFamily: F_SANS, fontSize: 14, color: INK, fontWeight: 500 }}>{row.name}</div>
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }}>{row.id}</div>
          </div>
        </div>
        <div style={{ fontFamily: F_SANS, fontSize: 13, color: "#4A453B" }}>
          {row.dept}
          {row.prevDept && <div style={{ fontSize: 11, color: GOLD }}>from {row.prevDept}</div>}
        </div>
        <div style={{ fontFamily: F_SANS, fontSize: 13, color: "#4A453B" }}>{row.role}</div>
        <div>
          <StatusBadge status={row.status} />
        </div>
        <div style={{ fontFamily: F_MONO, fontSize: 14, textAlign: "right", color: netDelta > 0 ? SAGE : netDelta < 0 ? RUST : "#9A9384" }}>
          {row.status === "joiner" && row.b && fmt(row.b.net)}
          {row.status === "exit" && row.a && fmt(row.a.net)}
          {(row.status === "changed" || row.status === "unchanged") && fmtSigned(netDelta)}
        </div>
      </div>

      <div className="md:hidden px-4 py-3" onClick={() => canExpand && setOpen((o) => !o)} style={{ cursor: canExpand ? "pointer" : "default" }}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {canExpand ? (
              open ? <ChevronDown size={14} color="#9A9384" /> : <ChevronRight size={14} color="#9A9384" />
            ) : (
              <span style={{ width: 14 }} />
            )}
            <div>
              <div style={{ fontFamily: F_SANS, fontSize: 14, color: INK, fontWeight: 500 }}>{row.name}</div>
              <div style={{ fontFamily: F_MONO, fontSize: 11, color: "#9A9384" }}>{row.id}</div>
            </div>
          </div>
          <StatusBadge status={row.status} />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2" style={{ fontFamily: F_MONO, fontSize: 11, color: "#4A453B" }}>
          <div>Dept: {row.dept}</div>
          <div>Role: {row.role}</div>
          <div className="col-span-2" style={{ color: netDelta > 0 ? SAGE : netDelta < 0 ? RUST : "#9A9384" }}>
            Net: {row.status === "joiner" && row.b ? fmt(row.b.net) : row.status === "exit" && row.a ? fmt(row.a.net) : fmtSigned(netDelta)}
          </div>
        </div>
      </div>

      {open && canExpand && row.a && row.b && (
        <div className="px-4 pb-4 pl-9">
          <div style={{ background: PAPER, borderRadius: 4, border: `1px solid ${LINE}` }} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-4 gap-y-2 p-4">
            {COMPONENT_KEYS.map((key) => {
              const d = row.deltas[key];
              if (!d) return null;
              return (
                <div key={key}>
                  <div style={{ fontFamily: F_MONO, fontSize: 10, letterSpacing: "0.08em", color: "#9A9384" }} className="uppercase">
                    {COMPONENT_LABELS[key]}
                  </div>
                  <div style={{ fontFamily: F_MONO, fontSize: 13, color: d > 0 ? SAGE : RUST }}>
                    {fmt(row.a![key])} {"\u2192"} {fmt(row.b![key])} ({fmtSigned(d)})
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
