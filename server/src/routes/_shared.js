import { pool } from "../db.js";

export async function isPayrollLocked() {
  const { rows } = await pool.query("SELECT is_locked FROM payroll_lock WHERE id = 1");
  return !!rows[0]?.is_locked;
}

export async function blockWhenLocked(req, res, next) {
  if (await isPayrollLocked()) {
    return res.status(423).json({ error: "Payroll is locked. Unlock approval gate before modifying data." });
  }
  next();
}
