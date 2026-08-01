/** Same auto-detection rules as the frontend's src/lib/excel/headerMap.ts,
 *  ported to plain JS so the server can parse sheets independently of the
 *  browser (needed for file-watch syncs with no UI involved). Keep the two
 *  in sync if you change one. */

export const HEADER_MAP = [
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
  { key: "otAmount", tests: ["ot amount", "ot pay", "overtime amount", "overtime pay"] },
  { key: "paymentStatus", tests: ["payment status", "salary status", "pay status"] },
  { key: "bankAccountMasked", tests: ["bank a/c (masked)", "bank account (masked)", "bank account masked", "bank a/c masked"] },
];

export const NUMERIC_KEYS = [
  "basic", "hra", "da", "allow", "gross", "pf", "tax", "otherDed",
  "deductions", "net", "totalDays", "presentDays", "lopDays", "paidLeave", "casualLeave", "otHours", "otAmount",
];

export const PAYROLL_KEYS = [...new Set(HEADER_MAP.map((r) => r.key))];
export const PAYROLL_KEY_SET = new Set(PAYROLL_KEYS);

export function normalizeHeader(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toAliasLookup(aliasMap) {
  if (!aliasMap) return null;
  if (aliasMap instanceof Map) return aliasMap;
  return new Map(Object.entries(aliasMap));
}

const CANONICAL_OVERRIDES = new Map([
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

export function resolvePayrollHeaderKey(norm, aliasMap) {
  if (CANONICAL_OVERRIDES.has(norm)) return CANONICAL_OVERRIDES.get(norm);
  const aliases = toAliasLookup(aliasMap);
  if (aliases?.has(norm)) return aliases.get(norm);
  const found = HEADER_MAP.find((m) => m.tests.some((t) => norm.includes(t)));
  return found?.key;
}

export function mapRow(raw, headers, aliasMap) {
  const out = {};
  headers.forEach((h, i) => {
    const norm = normalizeHeader(h);
    const key = resolvePayrollHeaderKey(norm, aliasMap);
    if (key && !(key in out)) {
      const val = raw[i];
      out[key] = NUMERIC_KEYS.includes(key)
        ? typeof val === "number" ? val : parseFloat(String(val)) || 0
        : val;
    }
  });

  const num = (v) => (typeof v === "number" && !isNaN(v) ? v : 0);
  if (out.gross === undefined) out.gross = num(out.basic) + num(out.hra) + num(out.da) + num(out.allow);
  if (out.deductions === undefined) out.deductions = num(out.pf) + num(out.tax) + num(out.otherDed);
  if (out.net === undefined) out.net = (out.gross ?? 0) - (out.deductions ?? 0);
  out.dept = out.dept || "Unassigned";
  out.role = out.role || "—";
  out.id = out.id || out.name || `ROW-${Math.random().toString(36).slice(2, 7)}`;

  const extraFields = {};
  for (const [key, value] of Object.entries(out)) {
    if (!PAYROLL_KEY_SET.has(key)) {
      extraFields[key] = value;
    }
  }
  out.extraFields = extraFields;
  return out;
}

/** Header rules for a "Licenses" / "Certifications" sheet, if the workbook has one. */
export const LICENSE_HEADER_MAP = [
  { key: "employeeId", tests: ["employee id", "emp id", "emp code"] },
  { key: "employeeName", tests: ["employee name", "name"] },
  { key: "type", tests: ["license type", "certification", "type"] },
  { key: "issueDate", tests: ["issue date", "issued"] },
  { key: "expiryDate", tests: ["expiry date", "expiry", "valid till", "valid until"] },
];

export const LICENSE_KEYS = [...new Set(LICENSE_HEADER_MAP.map((r) => r.key))];

export function resolveLicenseHeaderKey(norm, aliasMap) {
  const aliases = toAliasLookup(aliasMap);
  if (aliases?.has(norm)) return aliases.get(norm);
  const found = LICENSE_HEADER_MAP.find((m) => m.tests.some((t) => norm.includes(t)));
  return found?.key;
}

export function mapLicenseRow(raw, headers, aliasMap) {
  const out = {};
  headers.forEach((h, i) => {
    const norm = normalizeHeader(h);
    const key = resolveLicenseHeaderKey(norm, aliasMap);
    if (key && !(key in out)) out[key] = raw[i];
  });
  return out;
}

/** Sheet names that should be treated as the license/certification register
 *  rather than a month of payroll data. */
export const LICENSE_SHEET_NAMES = ["licenses", "certifications", "license register", "certs"];
