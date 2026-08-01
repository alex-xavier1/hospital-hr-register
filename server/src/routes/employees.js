import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole, ROLES } from "../auth.js";
import { logAudit } from "../audit.js";
import {
  getInactiveWindowMonths,
  recomputeEmployeeActiveStatus,
  setInactiveWindowMonths,
} from "../employeePolicy.js";

export const employeesRouter = Router();
employeesRouter.use(authRequired, requireRole(ROLES.ADMIN));

employeesRouter.get("/policy", async (req, res) => {
  const monthsWindow = await getInactiveWindowMonths();
  res.json({ monthsWindow });
});

employeesRouter.patch("/policy", async (req, res) => {
  const monthsWindow = Number(req.body?.monthsWindow);
  if (!Number.isFinite(monthsWindow)) {
    return res.status(400).json({ error: "monthsWindow must be a number" });
  }
  const normalized = await setInactiveWindowMonths(monthsWindow);
  const summary = await recomputeEmployeeActiveStatus(pool, normalized);

  await logAudit({
    req,
    action: "employee.policy.update",
    entity: "employee_policy",
    entityId: "inactive_window_months",
    details: { monthsWindow: normalized, changed: summary.changed },
  });

  res.json({ ok: true, monthsWindow: normalized, summary });
});

employeesRouter.post("/recompute-active", async (req, res) => {
  const summary = await recomputeEmployeeActiveStatus();
  await logAudit({
    req,
    action: "employee.active.recompute",
    entity: "employee_policy",
    entityId: "inactive_window_months",
    details: summary,
  });
  res.json({ ok: true, summary });
});

employeesRouter.get("/", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const activeParam = String(req.query.active || "").trim().toLowerCase();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 300);
  const offset = (page - 1) * limit;

  const params = [];
  const filters = [];

  if (q) {
    params.push(`%${q}%`);
    params.push(`%${q}%`);
    params.push(`%${q}%`);
    filters.push(`(employee_id ILIKE $${params.length - 2} OR name ILIKE $${params.length - 1} OR dept ILIKE $${params.length})`);
  }

  if (activeParam === "true" || activeParam === "false") {
    params.push(activeParam === "true");
    filters.push(`active = $${params.length}`);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";

  const countQuery = `SELECT COUNT(*)::int AS c FROM employees ${where}`;
  const listQuery = `
    SELECT employee_id, name, dept, role, active, first_seen_month, last_seen_month, first_seen_at, last_seen_at, updated_at
    FROM employees
    ${where}
    ORDER BY updated_at DESC, employee_id ASC
    LIMIT $${params.length + 1}
    OFFSET $${params.length + 2}
  `;

  const [{ rows: countRows }, { rows }] = await Promise.all([
    pool.query(countQuery, params),
    pool.query(listQuery, [...params, limit, offset]),
  ]);

  res.json({
    total: countRows[0]?.c || 0,
    page,
    limit,
    items: rows,
  });
});

employeesRouter.get("/:employeeId/history", async (req, res) => {
  const employeeId = String(req.params.employeeId || "").trim();
  if (!employeeId) return res.status(400).json({ error: "employeeId is required" });

  const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 240);

  const { rows } = await pool.query(
    `SELECT employee_id, month_label, name, dept, role, gross, deductions, net, present_days, lop_days, payment_status, bank_account_masked, source_file, captured_at, updated_at
     FROM employee_history
     WHERE employee_id = $1
     ORDER BY captured_at DESC
     LIMIT $2`,
    [employeeId, limit]
  );

  res.json({ employeeId, items: rows });
});

employeesRouter.patch("/:employeeId", async (req, res) => {
  const employeeId = String(req.params.employeeId || "").trim();
  if (!employeeId) return res.status(400).json({ error: "employeeId is required" });

  const updates = [];
  const values = [];

  if (req.body?.name !== undefined) {
    const name = String(req.body.name || "").trim();
    updates.push(`name = $${updates.length + 2}`);
    values.push(name || null);
  }
  if (req.body?.dept !== undefined) {
    const dept = String(req.body.dept || "").trim();
    updates.push(`dept = $${updates.length + 2}`);
    values.push(dept || null);
  }
  if (req.body?.role !== undefined) {
    const role = String(req.body.role || "").trim();
    updates.push(`role = $${updates.length + 2}`);
    values.push(role || null);
  }
  if (req.body?.active !== undefined) {
    if (typeof req.body.active !== "boolean") return res.status(400).json({ error: "active must be boolean" });
    updates.push(`active = $${updates.length + 2}`);
    values.push(req.body.active);
  }

  if (!updates.length) {
    return res.status(400).json({ error: "At least one field is required: name, dept, role, active" });
  }

  const { rows } = await pool.query(
    `UPDATE employees
     SET ${updates.join(", ")}, updated_at = now()
     WHERE employee_id = $1
     RETURNING employee_id, name, dept, role, active, first_seen_month, last_seen_month, first_seen_at, last_seen_at, updated_at`,
    [employeeId, ...values]
  );

  if (!rows[0]) return res.status(404).json({ error: "Employee not found" });

  await logAudit({
    req,
    action: "employee.update",
    entity: "employee",
    entityId: employeeId,
    details: {
      changed: Object.keys(req.body || {}).filter((k) => ["name", "dept", "role", "active"].includes(k)),
    },
  });

  res.json({ ok: true, employee: rows[0] });
});
