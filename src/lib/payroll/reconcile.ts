import type {
  ComparisonResult,
  ComparisonRow,
  ComponentKey,
  DeptSummary,
  PayrollRow,
} from "@/types/payroll";
import { COMPONENT_KEYS } from "@/types/payroll";

/** Compares two months of payroll rows (matched by Employee ID) and produces
 *  per-employee status (joiner / exit / changed / unchanged), department
 *  totals, and headline summary numbers. */
export function compare(rowsA: PayrollRow[], rowsB: PayrollRow[]): ComparisonResult {
  const mapA = new Map(rowsA.map((r) => [r.id, r]));
  const mapB = new Map(rowsB.map((r) => [r.id, r]));
  const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

  const results: ComparisonRow[] = [];

  allIds.forEach((id) => {
    const a = mapA.get(id) ?? null;
    const b = mapB.get(id) ?? null;

    if (a && !b) {
      results.push({ id, name: a.name, dept: a.dept, prevDept: null, role: a.role, status: "exit", a, b: null, deltas: {} });
      return;
    }
    if (!a && b) {
      results.push({ id, name: b.name, dept: b.dept, prevDept: null, role: b.role, status: "joiner", a: null, b, deltas: {} });
      return;
    }
    if (a && b) {
      const deltas: Partial<Record<ComponentKey, number>> = {};
      let changed = false;
      COMPONENT_KEYS.forEach((key) => {
        const diff = (b[key] || 0) - (a[key] || 0);
        if (diff !== 0) changed = true;
        deltas[key] = diff;
      });
      const deptChanged = a.dept !== b.dept;
      results.push({
        id,
        name: b.name || a.name,
        dept: b.dept,
        prevDept: deptChanged ? a.dept : null,
        role: b.role,
        status: changed || deptChanged ? "changed" : "unchanged",
        a,
        b,
        deltas,
      });
    }
  });

  const statusOrder: Record<string, number> = { joiner: 0, exit: 1, changed: 2, unchanged: 3 };
  results.sort((x, y) => {
    if (statusOrder[x.status] !== statusOrder[y.status]) return statusOrder[x.status] - statusOrder[y.status];
    return Math.abs(y.deltas.net || 0) - Math.abs(x.deltas.net || 0);
  });

  const summary = {
    totalA: rowsA.length,
    totalB: rowsB.length,
    joiners: results.filter((r) => r.status === "joiner").length,
    exits: results.filter((r) => r.status === "exit").length,
    changed: results.filter((r) => r.status === "changed").length,
    unchanged: results.filter((r) => r.status === "unchanged").length,
    netA: rowsA.reduce((s, r) => s + (r.net || 0), 0),
    netB: rowsB.reduce((s, r) => s + (r.net || 0), 0),
  };

  const deptMap = new Map<string, DeptSummary>();
  const touch = (dept: string) => {
    if (!deptMap.has(dept)) deptMap.set(dept, { dept, netA: 0, netB: 0, countA: 0, countB: 0 });
    return deptMap.get(dept)!;
  };
  rowsA.forEach((r) => {
    const d = touch(r.dept);
    d.netA += r.net;
    d.countA += 1;
  });
  rowsB.forEach((r) => {
    const d = touch(r.dept);
    d.netB += r.net;
    d.countB += 1;
  });

  return { results, summary, deptSummary: [...deptMap.values()] };
}
