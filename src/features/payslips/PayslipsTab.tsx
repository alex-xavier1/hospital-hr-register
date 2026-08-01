import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import type { MonthData } from "@/types/payroll";
import { Panel } from "@/components/ui/Panel";
import { Select } from "@/components/ui/Select";
import { F_MONO, F_SANS, MUTE, TEAL } from "@/lib/constants";
import { Payslip } from "./Payslip";

interface PayslipsTabProps {
  months: MonthData;
  order: string[];
}

export function PayslipsTab({ months, order }: PayslipsTabProps) {
  const [month, setMonth] = useState(order[order.length - 1] || "");
  const [empId, setEmpId] = useState("");

  useEffect(() => {
    if (!month && order.length) setMonth(order[order.length - 1]);
  }, [order, month]);

  const rows = months[month] || [];
  const row = rows.find((r) => r.id === empId);

  const doPrint = () => window.print();

  return (
    <div>
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Select
          value={month}
          onChange={(v) => {
            setMonth(v);
            setEmpId("");
          }}
          options={order}
          placeholder="Select month"
        />
        <Select value={empId} onChange={setEmpId} options={rows.map((r) => r.id)} placeholder="Select employee" />
        {row && (
          <button
            onClick={doPrint}
            style={{ fontFamily: F_MONO, fontSize: 12, color: TEAL, border: `1px solid ${TEAL}` }}
            className="flex items-center gap-2 px-3.5 py-2 rounded uppercase tracking-wide"
          >
            <Printer size={13} /> Print payslip
          </button>
        )}
      </div>
      {row ? (
        <Payslip row={row} month={month} hospitalName="Hospital Payroll Office" />
      ) : (
        <Panel style={{ padding: 32 }} className="text-center">
          <div style={{ fontFamily: F_SANS, color: MUTE, fontSize: 13 }}>Select a month and employee to generate a payslip.</div>
        </Panel>
      )}
    </div>
  );
}
