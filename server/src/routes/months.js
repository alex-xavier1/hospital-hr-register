import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole, ROLES } from "../auth.js";
import { clearCache, getCache, setCache } from "../cache.js";
import { logAudit } from "../audit.js";
import { blockWhenLocked } from "./_shared.js";

export const monthsRouter = Router();
monthsRouter.use(authRequired);

const rowToPayrollRow = (r) => ({
  id: r.employee_id,
  name: r.name,
  dept: r.dept,
  role: r.role,
  basic: Number(r.basic), hra: Number(r.hra), da: Number(r.da), allow: Number(r.allow), gross: Number(r.gross),
  pf: Number(r.pf), tax: Number(r.tax), otherDed: Number(r.other_ded), deductions: Number(r.deductions), net: Number(r.net),
  totalDays: r.total_days === null ? undefined : Number(r.total_days),
  presentDays: r.present_days === null ? undefined : Number(r.present_days),
  lopDays: r.lop_days === null ? undefined : Number(r.lop_days),
  paidLeave: r.paid_leave === null ? undefined : Number(r.paid_leave),
  casualLeave: r.casual_leave === null ? undefined : Number(r.casual_leave),
  otHours: r.ot_hours === null ? undefined : Number(r.ot_hours),
  otAmount: r.ot_amount === null ? undefined : Number(r.ot_amount),
  paymentStatus: r.payment_status || undefined,
  bankAccountMasked: r.bank_account_masked || undefined,
  extraFields: r.extra_fields || {},
});

// GET /api/months -> { order: string[], months: { [label]: PayrollRow[] } }
monthsRouter.get("/", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 1000);
  const cacheKey = `months:list:${q}:${page}:${limit}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  const params = [];
  let where = "";
  if (q) {
    params.push(`%${q}%`);
    where = `WHERE label ILIKE $${params.length}`;
  }

  params.push(limit);
  params.push((page - 1) * limit);
  const { rows: monthRows } = await pool.query(
    `SELECT label FROM months ${where} ORDER BY updated_at ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const order = monthRows.map((m) => m.label);

  const months = {};
  for (const label of order) {
    const { rows } = await pool.query(
      `SELECT * FROM payroll_rows WHERE month_label = $1 ORDER BY row_id ASC`,
      [label]
    );
    months[label] = rows.map(rowToPayrollRow);
  }
  const payload = { order, months };
  setCache(cacheKey, payload, 15000);
  res.json(payload);
});

// GET /api/months/rows?label=January%202026&q=john&page=1&limit=50
monthsRouter.get("/rows", async (req, res) => {
  const label = String(req.query.label || "").trim();
  if (!label) return res.status(400).json({ error: "label query is required" });

  const q = String(req.query.q || "").trim();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
  const offset = (page - 1) * limit;
  const cacheKey = `months:rows:${label}:${q}:${page}:${limit}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  const params = [label];
  const filters = [`month_label = $1`];
  if (q) {
    params.push(`%${q}%`);
    params.push(`%${q}%`);
    filters.push(`(employee_id ILIKE $${params.length - 1} OR name ILIKE $${params.length})`);
  }
  const where = `WHERE ${filters.join(" AND ")}`;

  const [{ rows: cRows }, { rows }] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS c FROM payroll_rows ${where}`, params),
    pool.query(
      `SELECT * FROM payroll_rows ${where} ORDER BY row_id ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);

  const payload = {
    label,
    page,
    limit,
    total: cRows[0]?.c || 0,
    rows: rows.map(rowToPayrollRow),
  };
  setCache(cacheKey, payload, 15000);
  res.json(payload);
});

// DELETE /api/months/:label
monthsRouter.delete("/:label", requireRole(ROLES.ADMIN, ROLES.OPERATOR), blockWhenLocked, async (req, res) => {
  await pool.query(`DELETE FROM months WHERE label = $1`, [req.params.label]);
  clearCache("months:");
  await logAudit({ req, action: "month.delete", entity: "month", entityId: req.params.label });
  res.json({ ok: true });
});
