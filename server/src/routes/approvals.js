import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole, ROLES } from "../auth.js";
import { logAudit } from "../audit.js";
import { clearCache } from "../cache.js";

export const approvalsRouter = Router();

approvalsRouter.use(authRequired);

approvalsRouter.get("/status", async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM payroll_lock WHERE id = 1");
  res.json(rows[0] || { id: 1, is_locked: false, lock_month: null, lock_note: null, locked_at: null, locked_by: null });
});

approvalsRouter.post("/lock", requireRole(ROLES.ADMIN), async (req, res) => {
  const lockMonth = String(req.body?.lockMonth || "").trim() || null;
  const lockNote = String(req.body?.lockNote || "").trim() || null;

  const { rows } = await pool.query(
    `INSERT INTO payroll_lock (id, is_locked, lock_month, lock_note, locked_at, locked_by)
     VALUES (1, true, $1, $2, now(), $3)
     ON CONFLICT (id) DO UPDATE
       SET is_locked = true,
           lock_month = EXCLUDED.lock_month,
           lock_note = EXCLUDED.lock_note,
           locked_at = now(),
           locked_by = EXCLUDED.locked_by
     RETURNING *`,
    [lockMonth, lockNote, req.user.userId]
  );

  clearCache();
  await logAudit({ req, action: "payroll.lock", entity: "approval", entityId: "1", details: { lockMonth, lockNote } });
  res.json({ ok: true, lock: rows[0] });
});

approvalsRouter.post("/unlock", requireRole(ROLES.ADMIN), async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO payroll_lock (id, is_locked, lock_month, lock_note, locked_at, locked_by)
     VALUES (1, false, null, null, null, null)
     ON CONFLICT (id) DO UPDATE
       SET is_locked = false,
           lock_month = null,
           lock_note = null,
           locked_at = null,
           locked_by = null
     RETURNING *`
  );

  clearCache();
  await logAudit({ req, action: "payroll.unlock", entity: "approval", entityId: "1" });
  res.json({ ok: true, lock: rows[0] });
});
