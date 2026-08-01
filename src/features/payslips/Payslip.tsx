import type { PayrollRow } from "@/types/payroll";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, PAPER_RAISED, RUST, SAGE, TEAL } from "@/lib/constants";
import { fmt } from "@/lib/format";

interface PayslipProps {
  row: PayrollRow;
  month: string;
  hospitalName: string;
}

export function Payslip({ row, month, hospitalName }: PayslipProps) {
  const earnings: [string, number][] = [
    ["Basic", row.basic],
    ["HRA", row.hra],
    ["DA", row.da],
    ["Allowances", row.allow],
    ...(row.otAmount ? ([["Overtime", row.otAmount]] as [string, number][]) : []),
  ];
  const extraEntries = Object.entries(row.extraFields || {}).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "");

  const prettyKey = (key: string) =>
    key
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^./, (s) => s.toUpperCase());

  const prettyValue = (value: unknown) => {
    if (typeof value === "number") return fmt(value);
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "string") return value;
    return JSON.stringify(value);
  };

  return (
    <div id="payslip-print-area" style={{ background: PAPER_RAISED, border: `1px solid ${LINE}`, borderRadius: 4, padding: 32, maxWidth: 640 }}>
      <div className="flex items-center justify-between mb-6" style={{ borderBottom: `2px solid ${TEAL}`, paddingBottom: 16 }}>
        <div>
          <div style={{ fontFamily: F_SERIF, fontSize: 20, color: TEAL }}>{hospitalName}</div>
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE, letterSpacing: "0.08em" }} className="uppercase mt-1">
            Payslip &middot; {month}
          </div>
        </div>
        <div
          style={{
            border: `2px solid ${GOLD}`,
            color: GOLD,
            borderRadius: "50%",
            width: 40,
            height: 40,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: F_MONO,
            fontSize: 8,
            textAlign: "center",
            transform: "rotate(-6deg)",
          }}
        >
          PAY
          <br />
          SLIP
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <Eyebrow>Employee</Eyebrow>
          <div style={{ fontFamily: F_SANS, fontSize: 14, color: INK }} className="mt-1">
            {row.name}
          </div>
        </div>
        <div>
          <Eyebrow>Employee ID</Eyebrow>
          <div style={{ fontFamily: F_MONO, fontSize: 13, color: INK }} className="mt-1">
            {row.id}
          </div>
        </div>
        <div>
          <Eyebrow>Department</Eyebrow>
          <div style={{ fontFamily: F_SANS, fontSize: 13, color: INK }} className="mt-1">
            {row.dept}
          </div>
        </div>
        <div>
          <Eyebrow>Designation</Eyebrow>
          <div style={{ fontFamily: F_SANS, fontSize: 13, color: INK }} className="mt-1">
            {row.role}
          </div>
        </div>
        {row.totalDays !== undefined && (
          <>
            <div>
              <Eyebrow>Present / Total Days</Eyebrow>
              <div style={{ fontFamily: F_MONO, fontSize: 13, color: INK }} className="mt-1">
                {row.presentDays} / {row.totalDays}
              </div>
            </div>
            <div>
              <Eyebrow>Loss of Pay Days</Eyebrow>
              <div style={{ fontFamily: F_MONO, fontSize: 13, color: (row.lopDays || 0) > 0 ? RUST : INK }} className="mt-1">
                {row.lopDays || 0}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-8">
        <div>
          <Eyebrow color={SAGE}>Earnings</Eyebrow>
          <div className="mt-2 flex flex-col gap-1.5">
            {earnings.map(([l, v]) => (
              <div key={l} className="flex justify-between" style={{ fontFamily: F_SANS, fontSize: 13 }}>
                <span style={{ color: "#4A453B" }}>{l}</span>
                <span style={{ fontFamily: F_MONO, color: INK }}>{fmt(v)}</span>
              </div>
            ))}
            <div className="flex justify-between mt-1 pt-1.5" style={{ borderTop: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 13, fontWeight: 600 }}>
              <span>Gross</span>
              <span>{fmt(row.gross)}</span>
            </div>
          </div>
        </div>
        <div>
          <Eyebrow color={RUST}>Deductions</Eyebrow>
          <div className="mt-2 flex flex-col gap-1.5">
            {([["Provident Fund", row.pf], ["Tax", row.tax], ["Other", row.otherDed]] as [string, number][]).map(([l, v]) => (
              <div key={l} className="flex justify-between" style={{ fontFamily: F_SANS, fontSize: 13 }}>
                <span style={{ color: "#4A453B" }}>{l}</span>
                <span style={{ fontFamily: F_MONO, color: INK }}>{fmt(v)}</span>
              </div>
            ))}
            <div className="flex justify-between mt-1 pt-1.5" style={{ borderTop: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 13, fontWeight: 600 }}>
              <span>Total</span>
              <span>{fmt(row.deductions)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center mt-6 pt-4" style={{ borderTop: `2px solid ${TEAL}` }}>
        <span style={{ fontFamily: F_SERIF, fontSize: 16, color: TEAL }}>Net Pay</span>
        <span style={{ fontFamily: F_MONO, fontSize: 22, color: TEAL, fontWeight: 600 }}>{fmt(row.net)}</span>
      </div>

      {extraEntries.length > 0 && (
        <div className="mt-5 pt-4" style={{ borderTop: `1px solid ${LINE}` }}>
          <Eyebrow>Mapped extra fields</Eyebrow>
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5">
            {extraEntries.map(([k, v]) => (
              <div key={k} className="flex justify-between" style={{ fontFamily: F_SANS, fontSize: 12.5 }}>
                <span style={{ color: "#4A453B" }}>{prettyKey(k)}</span>
                <span style={{ fontFamily: F_MONO, color: INK }}>{prettyValue(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
