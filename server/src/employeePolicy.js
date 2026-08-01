import { pool } from "./db.js";

const SETTING_KEY = "employee_inactive_window_months";

function normalizeWindow(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return 2;
  const rounded = Math.trunc(value);
  return Math.min(Math.max(rounded, 1), 24);
}

export async function getInactiveWindowMonths(executor = pool) {
  const { rows } = await executor.query(
    `SELECT value_json FROM app_settings WHERE key = $1`,
    [SETTING_KEY]
  );
  const months = normalizeWindow(rows[0]?.value_json?.months ?? 2);
  return months;
}

export async function setInactiveWindowMonths(months, executor = pool) {
  const normalized = normalizeWindow(months);
  await executor.query(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES ($1, jsonb_build_object('months', $2), now())
     ON CONFLICT (key) DO UPDATE
       SET value_json = EXCLUDED.value_json,
           updated_at = now()`,
    [SETTING_KEY, normalized]
  );
  return normalized;
}

export async function recomputeEmployeeActiveStatus(executor = pool, monthsWindowInput = null) {
  const monthsWindow = monthsWindowInput === null ? await getInactiveWindowMonths(executor) : normalizeWindow(monthsWindowInput);

  const { rows: recent } = await executor.query(
    `SELECT label
     FROM months
     ORDER BY updated_at DESC, label DESC
     LIMIT $1`,
    [monthsWindow]
  );
  const recentMonths = recent.map((r) => r.label);

  if (!recentMonths.length) {
    const { rows: countRows } = await executor.query(`SELECT COUNT(*)::int AS c FROM employees`);
    return {
      monthsWindow,
      recentMonths,
      changed: 0,
      activeCount: 0,
      inactiveCount: countRows[0]?.c || 0,
    };
  }

  const { rows: changedRows } = await executor.query(
    `WITH recent_months AS (
       SELECT unnest($1::text[]) AS month_label
     ), should_status AS (
       SELECT
         e.employee_id,
         EXISTS (
           SELECT 1
           FROM employee_history eh
           JOIN recent_months rm ON rm.month_label = eh.month_label
           WHERE eh.employee_id = e.employee_id
         ) AS should_active
       FROM employees e
     )
     UPDATE employees e
        SET active = s.should_active,
            updated_at = CASE WHEN e.active IS DISTINCT FROM s.should_active THEN now() ELSE e.updated_at END
       FROM should_status s
      WHERE e.employee_id = s.employee_id
        AND e.active IS DISTINCT FROM s.should_active
    RETURNING e.employee_id`,
    [recentMonths]
  );

  const { rows: summaryRows } = await executor.query(
    `SELECT
       COUNT(*) FILTER (WHERE active) ::int AS active_count,
       COUNT(*) FILTER (WHERE NOT active) ::int AS inactive_count
     FROM employees`
  );

  return {
    monthsWindow,
    recentMonths,
    changed: changedRows.length,
    activeCount: summaryRows[0]?.active_count || 0,
    inactiveCount: summaryRows[0]?.inactive_count || 0,
  };
}
