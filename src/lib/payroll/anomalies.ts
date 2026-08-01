import type { AnomalyFlag, AnomalyIssue, PayrollRow } from "@/types/payroll";
import { DEPARTMENTS } from "@/lib/constants";

const SEVERITY_RANK: Record<AnomalyIssue["severity"], number> = { high: 0, medium: 1, low: 2 };

/** Flags data-quality and outlier issues in one month's payroll sheet:
 *  duplicate IDs, missing deductions, negative net pay, department
 *  outliers, and attendance inconsistencies (present days > total days,
 *  unusually high LOP). Nothing here checks statutory compliance — it's
 *  purely "does this data look right before it's paid out". */
export function anomalyCheck(rows: PayrollRow[]): AnomalyFlag[] {
  const flags: AnomalyFlag[] = [];

  const idCounts = new Map<string, number>();
  rows.forEach((r) => idCounts.set(r.id, (idCounts.get(r.id) || 0) + 1));

  const deptAverages: Record<string, number> = {};
  [...DEPARTMENTS, "Unassigned"].forEach((d) => {
    const inDept = rows.filter((r) => r.dept === d);
    if (inDept.length) deptAverages[d] = inDept.reduce((s, r) => s + r.net, 0) / inDept.length;
  });

  rows.forEach((r) => {
    const issues: AnomalyIssue[] = [];

    if ((idCounts.get(r.id) || 0) > 1) {
      issues.push({ severity: "high", message: `Duplicate Employee ID (appears ${idCounts.get(r.id)}\u00d7 in this sheet)` });
    }
    if (r.gross > 0 && r.deductions === 0) {
      issues.push({ severity: "high", message: "No statutory deductions recorded despite positive gross pay" });
    }
    if (r.net < 0) {
      issues.push({ severity: "high", message: "Negative net salary" });
    }
    if (r.basic > r.gross) {
      issues.push({ severity: "high", message: "Basic pay exceeds gross pay \u2014 check source figures" });
    }
    if (r.dept === "Unassigned") {
      issues.push({ severity: "medium", message: "Department not specified" });
    }

    const avg = deptAverages[r.dept];
    if (avg && (r.net > avg * 1.8 || r.net < avg * 0.5)) {
      issues.push({
        severity: "medium",
        message: `Net salary is unusually far from the ${r.dept} department average`,
      });
    }
    if (r.presentDays !== undefined && r.totalDays !== undefined && r.presentDays > r.totalDays) {
      issues.push({ severity: "high", message: "Present days exceed total working days" });
    }
    if ((r.lopDays ?? 0) > 5) {
      issues.push({ severity: "low", message: `High loss-of-pay days this month (${r.lopDays}) \u2014 confirm attendance` });
    }

    if (issues.length) flags.push({ id: r.id, name: r.name, dept: r.dept, issues });
  });

  flags.sort((a, b) => {
    const aMax = Math.min(...a.issues.map((i) => SEVERITY_RANK[i.severity]));
    const bMax = Math.min(...b.issues.map((i) => SEVERITY_RANK[i.severity]));
    return aMax - bMax;
  });

  return flags;
}
