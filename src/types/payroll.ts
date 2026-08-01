/**
 * Domain types for the Hospital HR Register.
 *
 * A single "PayrollRow" represents one employee's payslip data for one
 * uploaded month. Everything else (reconciliation, trends, anomalies,
 * payslips) is derived from a collection of these rows.
 */

export interface PayrollRow {
  id: string;
  name: string;
  dept: string;
  role: string;

  // Earnings
  basic: number;
  hra: number;
  da: number;
  allow: number;
  gross: number;

  // Deductions
  pf: number;
  tax: number;
  otherDed: number;
  deductions: number;

  net: number;

  // Attendance (optional — present when the sheet includes attendance columns)
  totalDays?: number;
  presentDays?: number;
  lopDays?: number;
  paidLeave?: number;
  casualLeave?: number;
  otHours?: number;
  otAmount?: number;
  paymentStatus?: string;
  bankAccountMasked?: string;

  // Dynamically mapped, user-defined payroll columns captured from uploads.
  extraFields?: Record<string, unknown>;
}

/** A month's worth of payroll rows, keyed by the month label the user gave it (e.g. "August 2026"). */
export type MonthData = Record<string, PayrollRow[]>;

export type ComparisonStatus = "joiner" | "exit" | "changed" | "unchanged";

export const COMPONENT_KEYS = [
  "basic",
  "hra",
  "da",
  "allow",
  "gross",
  "deductions",
  "net",
] as const;
export type ComponentKey = (typeof COMPONENT_KEYS)[number];

export interface ComparisonRow {
  id: string;
  name: string;
  dept: string;
  prevDept: string | null;
  role: string;
  status: ComparisonStatus;
  a: PayrollRow | null;
  b: PayrollRow | null;
  deltas: Partial<Record<ComponentKey, number>>;
}

export interface ComparisonSummary {
  totalA: number;
  totalB: number;
  joiners: number;
  exits: number;
  changed: number;
  unchanged: number;
  netA: number;
  netB: number;
}

export interface DeptSummary {
  dept: string;
  netA: number;
  netB: number;
  countA: number;
  countB: number;
}

export interface ComparisonResult {
  results: ComparisonRow[];
  summary: ComparisonSummary;
  deptSummary: DeptSummary[];
}

export type AnomalySeverity = "high" | "medium" | "low";

export interface AnomalyIssue {
  severity: AnomalySeverity;
  message: string;
}

export interface AnomalyFlag {
  id: string;
  name: string;
  dept: string;
  issues: AnomalyIssue[];
}

export type LicenseStatusKind = "valid" | "expiring" | "expired";

export interface LicenseStatus {
  status: LicenseStatusKind;
  days: number;
  color: string;
  bg: string;
  label: string;
}

export interface LicenseRecord {
  key: string;
  employeeId: string;
  employeeName: string;
  type: string;
  issueDate: string;
  expiryDate: string;
}
