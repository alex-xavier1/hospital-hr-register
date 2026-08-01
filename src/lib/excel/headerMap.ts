import type { PayrollRow } from "@/types/payroll";

type MappableKey = keyof PayrollRow;

interface HeaderRule {
  key: MappableKey;
  tests: string[];
}

/** Each rule is checked with `header.includes(test)`, so header text can vary
 *  ("Employee ID", "Emp Code", "EmployeeID") and still map correctly. */
export const HEADER_MAP: HeaderRule[] = [
  { key: "id", tests: ["employee id", "emp id", "emp code", "employeeid", "empcode", "employee no", "emp no", "employee number", "staff id", "id"] },
  { key: "name", tests: ["employee name", "employee", "name"] },
  { key: "dept", tests: ["department", "department name", "dept", "unit", "cost center"] },
  { key: "role", tests: ["designation", "designation name", "role", "position", "job title"] },
  { key: "basic", tests: ["basic"] },
  { key: "hra", tests: ["hra", "house rent"] },
  { key: "da", tests: ["da", "dearness"] },
  { key: "allow", tests: ["allowance", "other allow"] },
  { key: "gross", tests: ["gross"] },
  { key: "pf", tests: ["pf", "provident"] },
  { key: "tax", tests: ["tax", "tds"] },
  { key: "otherDed", tests: ["other deduction", "other deductions"] },
  { key: "deductions", tests: ["total deduction", "total deductions", "deductions"] },
  { key: "net", tests: ["net salary", "net pay", "net"] },
  { key: "totalDays", tests: ["total days", "total day", "working days", "working day", "total working days", "payable days", "td", "wd"] },
  { key: "presentDays", tests: ["present days", "present day", "days present", "days worked", "worked days", "paid days", "pd"] },
  { key: "lopDays", tests: ["lop", "loss of pay", "absent days", "leave without pay", "lwp", "absent"] },
  { key: "paidLeave", tests: ["paid leave", "paidleave", "pl"] },
  { key: "casualLeave", tests: ["casual leave", "casualleave", "cl"] },
  { key: "otHours", tests: ["ot hours", "overtime hours"] },
  { key: "otAmount", tests: ["ot amount", "overtime amount", "overtime pay"] },
];

export const NUMERIC_KEYS: MappableKey[] = [
  "basic",
  "hra",
  "da",
  "allow",
  "gross",
  "pf",
  "tax",
  "otherDed",
  "deductions",
  "net",
  "totalDays",
  "presentDays",
  "lopDays",
  "paidLeave",
  "casualLeave",
  "otHours",
  "otAmount",
];

const CANONICAL_OVERRIDES = new Map<string, MappableKey>([
  ["working days", "totalDays"],
  ["working day", "totalDays"],
  ["total working days", "totalDays"],
  ["total days", "totalDays"],
  ["present days", "presentDays"],
  ["present day", "presentDays"],
  ["days present", "presentDays"],
  ["paid days", "presentDays"],
  ["absent days", "lopDays"],
  ["leave without pay", "lopDays"],
  ["lwp", "lopDays"],
  ["paid leave", "paidLeave"],
  ["casual leave", "casualLeave"],
]);

/** Maps one raw spreadsheet row (array of cell values, aligned to `headers`)
 *  into a typed PayrollRow, filling in any derivable totals that were left
 *  out of the source sheet (gross, deductions, net). */
export function mapRow(raw: unknown[], headers: unknown[]): PayrollRow {
  const out: Record<string, unknown> = {};

  headers.forEach((h, i) => {
    const norm = String(h ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const direct = CANONICAL_OVERRIDES.get(norm);
    const found = direct ? { key: direct } : HEADER_MAP.find((m) => m.tests.some((t) => norm.includes(t)));
    if (found && !(found.key in out)) {
      const val = raw[i];
      out[found.key] = NUMERIC_KEYS.includes(found.key)
        ? typeof val === "number"
          ? val
          : parseFloat(String(val)) || 0
        : val;
    }
  });

  const num = (v: unknown): number => (typeof v === "number" && !isNaN(v) ? v : 0);

  if (out.gross === undefined) {
    out.gross = num(out.basic) + num(out.hra) + num(out.da) + num(out.allow);
  }
  if (out.deductions === undefined) {
    out.deductions = num(out.pf) + num(out.tax) + num(out.otherDed);
  }
  if (out.net === undefined) {
    out.net = (out.gross as number) - (out.deductions as number);
  }
  out.dept = out.dept || "Unassigned";
  out.role = out.role || "\u2014";
  out.id = out.id || out.name || `ROW-${Math.random().toString(36).slice(2, 7)}`;

  return out as unknown as PayrollRow;
}
