import type { LicenseRecord, PayrollRow } from "@/types/payroll";
import { computeFromAttendance } from "@/lib/payroll/calc";

type StaffTuple = [id: string, name: string, dept: string, role: string];

const STAFF: StaffTuple[] = [
  ["EMP-101", "Anita Sharma", "Cardiology", "Senior Nurse"],
  ["EMP-102", "Rajesh Kumar", "Emergency", "Duty Doctor"],
  ["EMP-103", "Priya Menon", "Radiology", "Technician"],
  ["EMP-104", "Sunil Verma", "Pharmacy", "Pharmacist"],
  ["EMP-105", "Kavita Rao", "ICU", "Staff Nurse"],
  ["EMP-106", "Arjun Nair", "Pathology", "Lab Technician"],
  ["EMP-107", "Fatima Sheikh", "Administration", "HR Executive"],
  ["EMP-108", "Vikram Singh", "Cardiology", "Consultant"],
  ["EMP-109", "Meera Iyer", "Nursing", "Ward Nurse"],
  ["EMP-110", "Deepak Joshi", "Emergency", "Paramedic"],
  ["EMP-111", "Sneha Pillai", "ICU", "Staff Nurse"],
  ["EMP-112", "Ramesh Gupta", "Administration", "Accounts Officer"],
];

const BASE_PAY: Record<string, [basic: number, hra: number, da: number, allow: number]> = {
  "EMP-101": [42000, 12000, 6000, 2000],
  "EMP-102": [68000, 18000, 9000, 3000],
  "EMP-103": [35000, 9000, 5000, 1500],
  "EMP-104": [38000, 10000, 5200, 1500],
  "EMP-105": [40000, 11000, 5600, 1800],
  "EMP-106": [32000, 8000, 4400, 1200],
  "EMP-107": [45000, 12000, 6200, 2000],
  "EMP-108": [95000, 22000, 12000, 4000],
  "EMP-109": [36000, 9500, 5000, 1500],
  "EMP-110": [33000, 8500, 4600, 1300],
  "EMP-111": [40000, 11000, 5600, 1800],
  "EMP-112": [37000, 9800, 5100, 1600],
};

interface Overrides {
  [id: string]: { basic?: number; dept?: string };
}

interface ExtraHire {
  id: string;
  name: string;
  dept: string;
  role: string;
  basic: number;
  hra: number;
  da: number;
  allow: number;
}

function makeMonth(
  overrides: Overrides,
  dropId: string | null,
  extraHire: ExtraHire | null,
  lopMap: Record<string, number>
): PayrollRow[] {
  const base = STAFF.filter(([id]) => id !== dropId).map(([id, name, dept, role]) => {
    const [basic, hra, da, allow] = BASE_PAY[id];
    const o = overrides[id] || {};
    return { id, name, dept: o.dept || dept, role, basic: o.basic || basic, hra, da, allow };
  });
  const rows = extraHire ? [...base, extraHire] : base;

  return rows.map((r) => {
    const totalDays = 30;
    const lopDays = lopMap[r.id] || 0;
    const otHours = r.id === "EMP-102" ? 12 : 0;
    const computed = computeFromAttendance({
      basic: r.basic,
      hra: r.hra,
      da: r.da,
      allow: r.allow,
      totalDays,
      lopDays,
      otHours,
    });
    return { ...r, totalDays, lopDays, otHours, ...computed } as PayrollRow;
  });
}

/** Builds three months (June, July, August 2026) of sample hospital payroll
 *  data with a joiner, an exit, department transfer, pay raises, overtime,
 *  LOP days, and two intentional anomalies — enough to exercise every tab. */
export function buildSampleSeries(): { label: string; rows: PayrollRow[] }[] {
  const june = makeMonth({}, null, null, { "EMP-104": 1 });

  const july = makeMonth(
    { "EMP-101": { basic: 44000 }, "EMP-102": { dept: "ICU" }, "EMP-112": { basic: 34000 } },
    "EMP-106",
    { id: "EMP-113", name: "Divya Krishnan", dept: "Pathology", role: "Lab Technician", basic: 31000, hra: 8000, da: 4200, allow: 1200 },
    { "EMP-109": 3 }
  );
  // Intentional anomaly for the demo: missing deductions on one record.
  const zeroDeductionRow = july.find((r) => r.id === "EMP-110");
  if (zeroDeductionRow) {
    zeroDeductionRow.deductions = 0;
    zeroDeductionRow.net = zeroDeductionRow.gross;
  }

  const august = makeMonth(
    { "EMP-101": { basic: 44000 }, "EMP-108": { basic: 98000 }, "EMP-102": { dept: "ICU" }, "EMP-112": { basic: 34000 } },
    "EMP-106",
    { id: "EMP-113", name: "Divya Krishnan", dept: "Pathology", role: "Lab Technician", basic: 31500, hra: 8000, da: 4200, allow: 1200 },
    { "EMP-105": 2 }
  );

  return [
    { label: "June 2026", rows: june },
    { label: "July 2026", rows: july },
    { label: "August 2026", rows: august },
  ];
}

export function buildSampleLicenses(): LicenseRecord[] {
  const today = new Date();
  const addDays = (d: number) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10);
  return [
    { key: "L1", employeeId: "EMP-101", employeeName: "Anita Sharma", type: "Nursing Council Registration", issueDate: "2023-04-01", expiryDate: addDays(21) },
    { key: "L2", employeeId: "EMP-102", employeeName: "Rajesh Kumar", type: "Medical Council Registration", issueDate: "2022-01-15", expiryDate: addDays(400) },
    { key: "L3", employeeId: "EMP-105", employeeName: "Kavita Rao", type: "BLS Certification", issueDate: "2024-06-01", expiryDate: addDays(-10) },
    { key: "L4", employeeId: "EMP-108", employeeName: "Vikram Singh", type: "ACLS Certification", issueDate: "2023-09-01", expiryDate: addDays(200) },
    { key: "L5", employeeId: "EMP-111", employeeName: "Sneha Pillai", type: "Fire Safety Training", issueDate: "2024-02-01", expiryDate: addDays(45) },
  ];
}
