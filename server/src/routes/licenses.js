import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole, ROLES } from "../auth.js";
import { clearCache, getCache, setCache } from "../cache.js";
import { logAudit } from "../audit.js";
import { blockWhenLocked } from "./_shared.js";

export const licensesRouter = Router();
licensesRouter.use(authRequired);

const rowToLicense = (r) => ({
  key: r.key,
  employeeId: r.employee_id,
  employeeName: r.employee_name,
  type: r.type,
  issueDate: r.issue_date,
  expiryDate: r.expiry_date,
});

licensesRouter.get("/", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 300, 1), 1000);
  const offset = (page - 1) * limit;
  const cacheKey = `licenses:${q}:${page}:${limit}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  const params = [];
  let where = "";
  if (q) {
    params.push(`%${q}%`);
    params.push(`%${q}%`);
    params.push(`%${q}%`);
    where = `WHERE employee_id ILIKE $1 OR employee_name ILIKE $2 OR type ILIKE $3`;
  }

  const { rows } = await pool.query(
    `SELECT * FROM licenses ${where} ORDER BY updated_at ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  const payload = rows.map(rowToLicense);
  setCache(cacheKey, payload, 15000);
  res.json(payload);
});

// Manual add/edit from the dashboard UI (in addition to whatever a
// "Licenses" sheet in the workbook syncs in automatically).
licensesRouter.put("/", requireRole(ROLES.ADMIN, ROLES.OPERATOR), blockWhenLocked, async (req, res) => {
  const list = req.body;
  if (!Array.isArray(list)) return res.status(400).json({ error: "Expected an array of license records" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM licenses`);
    for (const r of list) {
      await client.query(
        `INSERT INTO licenses (key, employee_id, employee_name, type, issue_date, expiry_date, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6, now())`,
        [r.key, r.employeeId ?? null, r.employeeName ?? null, r.type ?? null, r.issueDate ?? null, r.expiryDate ?? null]
      );
    }
    await client.query("COMMIT");
    clearCache("licenses:");
    await logAudit({ req, action: "licenses.replace", entity: "license", details: { count: list.length } });
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});
