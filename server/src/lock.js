import { pool } from "./db.js";

export async function getLockStatus() {
  const { rows } = await pool.query("SELECT * FROM payroll_lock WHERE id = 1");
  if (!rows[0]) return { is_locked: false };
  return rows[0];
}

export async function assertUnlocked(req, res, next) {
  const lock = await getLockStatus();
  if (lock.is_locked) {
    return res.status(423).json({
      error: "Payroll is locked for approval. Unlock before modifying data.",
      lockedAt: lock.locked_at,
      lockMonth: lock.lock_month,
      lockNote: lock.lock_note,
    });
  }
  next();
}
