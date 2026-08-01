import "dotenv/config";
import pg from "pg";
import crypto from "node:crypto";

const { Pool } = pg;

function getArg(name) {
  const i = process.argv.indexOf(name);
  if (i === -1) return null;
  return process.argv[i + 1] || null;
}

function hasFlag(name) {
  return process.argv.includes(name);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const yes = hasFlag("--yes");
const email = String(getArg("--email") || "").toLowerCase().trim();
const password = String(getArg("--password") || "");
const createIfMissing = hasFlag("--create-if-missing");
const name = String(getArg("--name") || "HR Admin").trim();
const role = String(getArg("--role") || "hr_admin").trim();

if (!yes) {
  console.error("Refusing to reset password without confirmation. Re-run with --yes");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL in server/.env");
  process.exit(1);
}
if (!email || !password) {
  console.error("Usage: node scripts/resetUserPassword.mjs --email <email> --password <newPassword> --yes [--create-if-missing] [--name <name>] [--role hr_admin|payroll_operator|auditor]");
  process.exit(1);
}
if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}
if (!["hr_admin", "payroll_operator", "auditor"].includes(role)) {
  console.error("Invalid role. Use hr_admin, payroll_operator, or auditor.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT id, email, name, role, active FROM users WHERE email = $1`,
      [email]
    );

    if (!existing.rows[0]) {
      if (!createIfMissing) {
        throw new Error("User not found. Add --create-if-missing to create a new user.");
      }

      const inserted = await client.query(
        `INSERT INTO users (email, name, password_hash, role, active)
         VALUES ($1,$2,$3,$4,true)
         RETURNING id, email, name, role, active`,
        [email, name || "HR Admin", hashPassword(password), role]
      );

      await client.query(
        `INSERT INTO audit_log (user_email, user_role, action, entity, entity_id, details)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        ["system-script", "system", "user.password.create", "user", String(inserted.rows[0].id), JSON.stringify({ email: inserted.rows[0].email })]
      );

      await client.query("COMMIT");
      console.log(`Created user ${inserted.rows[0].email} with role ${inserted.rows[0].role} and set password.`);
      return;
    }

    const updated = await client.query(
      `UPDATE users
       SET password_hash = $2,
           active = true,
           updated_at = now()
       WHERE email = $1
       RETURNING id, email, name, role, active`,
      [email, hashPassword(password)]
    );

    await client.query(
      `INSERT INTO audit_log (user_email, user_role, action, entity, entity_id, details)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      ["system-script", "system", "user.password.reset", "user", String(updated.rows[0].id), JSON.stringify({ email: updated.rows[0].email })]
    );

    await client.query("COMMIT");
    console.log(`Reset password for ${updated.rows[0].email} (active=${updated.rows[0].active}).`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Failed to reset password:", err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
