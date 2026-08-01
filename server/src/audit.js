import { pool } from "./db.js";

export async function logAudit({
  req,
  action,
  entity,
  entityId = null,
  filePath = null,
  details = null,
  executor = pool,
}) {
  const user = req?.user || {};
  const ip = req?.ip || null;
  await executor.query(
    `INSERT INTO audit_log
      (user_id, user_email, user_role, action, entity, entity_id, file_path, details, ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      user.userId ?? null,
      user.email ?? null,
      user.role ?? null,
      action,
      entity,
      entityId,
      filePath,
      details ? JSON.stringify(details) : null,
      ip,
    ]
  );
}
