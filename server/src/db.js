import pg from "pg";
import "dotenv/config";

const { Pool } = pg;

function buildConnectionString() {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) {
    throw new Error(
      "Missing DATABASE_URL. Create server/.env (copy from .env.example) and set DATABASE_URL, e.g. postgres://postgres:<password>@localhost:5432/hospital_hr_register"
    );
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      "Invalid DATABASE_URL format. Expected postgres://user:password@host:5432/database"
    );
  }

  if (!parsed.password) {
    throw new Error(
      "DATABASE_URL is missing a password. Update server/.env with postgres://<user>:<password>@localhost:5432/hospital_hr_register"
    );
  }

  return raw;
}

export const pool = new Pool({
  connectionString: buildConnectionString(),
});

/** Creates every table the app needs if it doesn't already exist.
 *  Safe to run on every boot — pure `IF NOT EXISTS` / no destructive DDL. */
export async function ensureSchema() {
  const defaultInactiveWindow = Math.min(
    Math.max(Number(process.env.INACTIVE_EMPLOYEE_WINDOW_MONTHS || 2) || 2, 1),
    24
  );
  const defaultInactiveWindowSql = String(defaultInactiveWindow);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS months (
      label       TEXT PRIMARY KEY,
      sheet_name  TEXT NOT NULL,
      source_file TEXT,
      row_count   INTEGER NOT NULL DEFAULT 0,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS payroll_rows (
      row_id        BIGSERIAL PRIMARY KEY,
      month_label   TEXT NOT NULL REFERENCES months(label) ON DELETE CASCADE,
      employee_id   TEXT NOT NULL,
      name          TEXT,
      dept          TEXT,
      role          TEXT,
      basic         NUMERIC DEFAULT 0,
      hra           NUMERIC DEFAULT 0,
      da            NUMERIC DEFAULT 0,
      allow         NUMERIC DEFAULT 0,
      gross         NUMERIC DEFAULT 0,
      pf            NUMERIC DEFAULT 0,
      tax           NUMERIC DEFAULT 0,
      other_ded     NUMERIC DEFAULT 0,
      deductions    NUMERIC DEFAULT 0,
      net           NUMERIC DEFAULT 0,
      total_days    NUMERIC,
      present_days  NUMERIC,
      lop_days      NUMERIC,
      paid_leave    NUMERIC,
      casual_leave  NUMERIC,
      ot_hours      NUMERIC,
      ot_amount     NUMERIC,
      payment_status TEXT,
      bank_account_masked TEXT,
      extra_fields  JSONB NOT NULL DEFAULT '{}'::jsonb
    );
    CREATE INDEX IF NOT EXISTS idx_payroll_rows_month ON payroll_rows(month_label);
    CREATE INDEX IF NOT EXISTS idx_payroll_rows_employee_id ON payroll_rows(employee_id);
    CREATE INDEX IF NOT EXISTS idx_payroll_rows_month_employee ON payroll_rows(month_label, employee_id);
    ALTER TABLE payroll_rows ADD COLUMN IF NOT EXISTS extra_fields JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE payroll_rows ADD COLUMN IF NOT EXISTS paid_leave NUMERIC;
    ALTER TABLE payroll_rows ADD COLUMN IF NOT EXISTS casual_leave NUMERIC;
    ALTER TABLE payroll_rows ADD COLUMN IF NOT EXISTS payment_status TEXT;
    ALTER TABLE payroll_rows ADD COLUMN IF NOT EXISTS bank_account_masked TEXT;

    CREATE TABLE IF NOT EXISTS employees (
      employee_id       TEXT PRIMARY KEY,
      name              TEXT,
      dept              TEXT,
      role              TEXT,
      active            BOOLEAN NOT NULL DEFAULT true,
      first_seen_month  TEXT,
      last_seen_month   TEXT,
      first_seen_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_employees_last_seen ON employees(last_seen_at DESC);

    CREATE TABLE IF NOT EXISTS employee_history (
      employee_id          TEXT NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
      month_label          TEXT NOT NULL REFERENCES months(label) ON DELETE CASCADE,
      name                 TEXT,
      dept                 TEXT,
      role                 TEXT,
      gross                NUMERIC DEFAULT 0,
      deductions           NUMERIC DEFAULT 0,
      net                  NUMERIC DEFAULT 0,
      present_days         NUMERIC,
      lop_days             NUMERIC,
      payment_status       TEXT,
      bank_account_masked  TEXT,
      source_file          TEXT,
      captured_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (employee_id, month_label)
    );
    CREATE INDEX IF NOT EXISTS idx_employee_history_month ON employee_history(month_label);
    CREATE INDEX IF NOT EXISTS idx_employee_history_captured ON employee_history(captured_at DESC);

    CREATE TABLE IF NOT EXISTS app_settings (
      key         TEXT PRIMARY KEY,
      value_json  JSONB NOT NULL,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS licenses (
      key            TEXT PRIMARY KEY,
      employee_id    TEXT,
      employee_name  TEXT,
      type           TEXT,
      issue_date     TEXT,
      expiry_date    TEXT,
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS sync_log (
      id            BIGSERIAL PRIMARY KEY,
      file_path     TEXT NOT NULL,
      status        TEXT NOT NULL,
      sheets_synced INTEGER NOT NULL DEFAULT 0,
      message       TEXT,
      synced_at     TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS header_aliases (
      alias_norm    TEXT PRIMARY KEY,
      alias_raw     TEXT NOT NULL,
      canonical_key TEXT NOT NULL,
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS observed_headers (
      header_norm    TEXT PRIMARY KEY,
      header_raw     TEXT NOT NULL,
      sheet_name     TEXT,
      sheet_kind     TEXT NOT NULL,
      source_file    TEXT,
      mapped_key     TEXT,
      seen_count     INTEGER NOT NULL DEFAULT 1,
      first_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS users (
      id            BIGSERIAL PRIMARY KEY,
      email         TEXT UNIQUE NOT NULL,
      name          TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('hr_admin','payroll_operator','auditor')),
      active        BOOLEAN NOT NULL DEFAULT true,
      title         TEXT,
      phone         TEXT,
      avatar_url    TEXT,
      preferences   JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE users ADD COLUMN IF NOT EXISTS title TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{}'::jsonb;

    CREATE TABLE IF NOT EXISTS payroll_lock (
      id          INTEGER PRIMARY KEY CHECK (id = 1),
      is_locked   BOOLEAN NOT NULL DEFAULT false,
      lock_month  TEXT,
      lock_note   TEXT,
      locked_at   TIMESTAMPTZ,
      locked_by   BIGINT REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id          BIGSERIAL PRIMARY KEY,
      user_id     BIGINT,
      user_email  TEXT,
      user_role   TEXT,
      action      TEXT NOT NULL,
      entity      TEXT NOT NULL,
      entity_id   TEXT,
      file_path   TEXT,
      details     JSONB,
      ip          TEXT,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_log(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);

    INSERT INTO payroll_lock (id, is_locked)
    VALUES (1, false)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO app_settings (key, value_json)
    VALUES ('employee_inactive_window_months', jsonb_build_object('months', ${defaultInactiveWindowSql}))
    ON CONFLICT (key) DO NOTHING;
  `);
}
