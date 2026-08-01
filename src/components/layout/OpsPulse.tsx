import { AlertTriangle, Activity, ShieldCheck, Sparkles } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { anomalyCheck } from "@/lib/payroll/anomalies";
import { licenseStatus } from "@/lib/payroll/licenses";
import { fmtSigned } from "@/lib/format";
import type { LicenseRecord, MonthData } from "@/types/payroll";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, RUST, SAGE, TEAL } from "@/lib/constants";

interface OpsPulseProps {
  months: MonthData;
  order: string[];
  licenses: LicenseRecord[];
  unmappedHeaderCount: number;
}

function trendDirection(value: number) {
  if (value > 0) return { label: "rising", color: SAGE };
  if (value < 0) return { label: "cooling", color: RUST };
  return { label: "steady", color: MUTE };
}

export function OpsPulse({ months, order, licenses, unmappedHeaderCount }: OpsPulseProps) {
  if (order.length === 0) {
    return null;
  }

  const latestLabel = order[order.length - 1];
  const prevLabel = order[order.length - 2] || null;
  const latestRows = months[latestLabel] || [];
  const prevRows = prevLabel ? months[prevLabel] || [] : [];

  const latestNet = latestRows.reduce((sum, row) => sum + row.net, 0);
  const prevNet = prevRows.reduce((sum, row) => sum + row.net, 0);
  const netDelta = prevLabel ? latestNet - prevNet : 0;

  const headcountDelta = prevLabel ? latestRows.length - prevRows.length : 0;
  const direction = trendDirection(netDelta);

  const anomalies = anomalyCheck(latestRows);
  const highRiskCount = anomalies.filter((a) => a.issues.some((i) => i.severity === "high")).length;

  const licenseRisk = licenses.reduce(
    (acc, rec) => {
      const st = licenseStatus(rec.expiryDate);
      if (st.status === "expired") acc.expired += 1;
      if (st.status === "expiring") acc.expiring += 1;
      return acc;
    },
    { expired: 0, expiring: 0 }
  );

  const sparkData = order.slice(-6).map((label) => {
    const rows = months[label] || [];
    return {
      label,
      net: rows.reduce((sum, row) => sum + row.net, 0),
    };
  });
  const maxNet = Math.max(...sparkData.map((d) => d.net), 1);

  const dataConfidence = Math.max(0, 100 - Math.min(80, unmappedHeaderCount * 5 + highRiskCount * 2));

  return (
    <Panel className="mb-7 overflow-hidden" style={{ padding: 0 }}>
      <div
        style={{
          borderBottom: `1px solid ${LINE}`,
          background: "linear-gradient(120deg, rgba(13,122,119,0.14), rgba(201,154,46,0.12))",
        }}
        className="px-5 py-4 md:px-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Eyebrow color={TEAL}>Operations Pulse</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 26, color: INK }}>
              {latestLabel} workforce briefing
            </div>
            <div style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="mt-1">
              Performance signal is {direction.label}; data confidence at {dataConfidence}%.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              style={{ fontFamily: F_MONO, fontSize: 11, color: "#0A555E", border: "1px solid rgba(10,85,94,0.25)" }}
              className="px-2.5 py-1 rounded-full uppercase tracking-wide"
            >
              Headcount {latestRows.length}
            </span>
            <span
              style={{ fontFamily: F_MONO, fontSize: 11, color: "#0A555E", border: "1px solid rgba(10,85,94,0.25)" }}
              className="px-2.5 py-1 rounded-full uppercase tracking-wide"
            >
              Net {fmtSigned(netDelta)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-3 p-4 md:p-5">
        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <Eyebrow>Payroll momentum</Eyebrow>
            <Activity size={14} color={TEAL} />
          </div>
          <div style={{ fontFamily: F_SERIF, fontSize: 24, color: direction.color }} className="mt-2">
            {fmtSigned(netDelta)}
          </div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
            vs {prevLabel || "previous cycle"}
          </div>
        </div>

        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <Eyebrow>Workforce movement</Eyebrow>
            <Sparkles size={14} color={GOLD} />
          </div>
          <div style={{ fontFamily: F_SERIF, fontSize: 24, color: headcountDelta >= 0 ? SAGE : RUST }} className="mt-2">
            {headcountDelta >= 0 ? "+" : ""}{headcountDelta}
          </div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
            net employee change
          </div>
        </div>

        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <Eyebrow>Compliance pressure</Eyebrow>
            <ShieldCheck size={14} color={licenseRisk.expired > 0 ? RUST : TEAL} />
          </div>
          <div style={{ fontFamily: F_SERIF, fontSize: 24, color: licenseRisk.expired > 0 ? RUST : INK }} className="mt-2">
            {licenseRisk.expired + licenseRisk.expiring}
          </div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
            licenses expiring or expired
          </div>
        </div>

        <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <Eyebrow>Risk radar</Eyebrow>
            <AlertTriangle size={14} color={highRiskCount > 0 ? RUST : GOLD} />
          </div>
          <div style={{ fontFamily: F_SERIF, fontSize: 24, color: highRiskCount > 0 ? RUST : INK }} className="mt-2">
            {highRiskCount}
          </div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
            high-severity payroll anomalies
          </div>
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${LINE}` }} className="px-5 py-4 md:px-6">
        <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE, letterSpacing: "0.06em" }} className="uppercase mb-2">
          6-cycle payroll velocity
        </div>
        <div className="grid grid-cols-6 gap-2 items-end h-16">
          {sparkData.map((d) => (
            <div key={d.label} className="flex flex-col items-center gap-1">
              <div
                style={{
                  width: "100%",
                  height: `${Math.max(8, (d.net / maxNet) * 52)}px`,
                  background: "linear-gradient(180deg, rgba(13,122,119,0.95), rgba(8,75,87,0.9))",
                  borderRadius: 6,
                }}
              />
              <div style={{ fontFamily: F_MONO, fontSize: 10, color: MUTE }}>
                {d.label.split(" ")[0].slice(0, 3)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
