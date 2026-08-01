import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const yes = process.argv.includes("--yes");
if (!yes) {
  console.error("Refusing to clear DB without confirmation. Re-run with --yes");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL in server/.env");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Keep schema; remove operational data only.
    await client.query("TRUNCATE TABLE payroll_rows RESTART IDENTITY CASCADE");
    await client.query("TRUNCATE TABLE months RESTART IDENTITY CASCADE");
    await client.query("TRUNCATE TABLE licenses RESTART IDENTITY CASCADE");
    await client.query("TRUNCATE TABLE sync_log RESTART IDENTITY CASCADE");
    await client.query("TRUNCATE TABLE observed_headers RESTART IDENTITY CASCADE");

    await client.query("COMMIT");
    console.log("Cleared months, payroll_rows, licenses, sync_log, and observed_headers.");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Failed to clear DB:", err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
