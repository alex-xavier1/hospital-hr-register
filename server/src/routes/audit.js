import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole, ROLES } from "../auth.js";

export const auditRouter = Router();

auditRouter.use(authRequired);
auditRouter.use(requireRole(ROLES.ADMIN, ROLES.AUDITOR));

auditRouter.get("/", async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const offset = (page - 1) * limit;
  const action = String(req.query.action || "").trim();
  const entity = String(req.query.entity || "").trim();
  const user = String(req.query.user || "").trim();
  const file = String(req.query.file || "").trim();

  const clauses = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    clauses.push(sql.replace("?", `$${params.length}`));
  };

  if (action) add("action ILIKE ?", `%${action}%`);
  if (entity) add("entity ILIKE ?", `%${entity}%`);
  if (user) add("user_email ILIKE ?", `%${user}%`);
  if (file) add("file_path ILIKE ?", `%${file}%`);

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const countSql = `SELECT COUNT(*)::int AS c FROM audit_log ${where}`;
  const dataSql = `
    SELECT id, user_id, user_email, user_role, action, entity, entity_id, file_path, details, ip, created_at
    FROM audit_log
    ${where}
    ORDER BY created_at DESC
    LIMIT $${params.length + 1}
    OFFSET $${params.length + 2}
  `;

  const [{ rows: cRows }, { rows }] = await Promise.all([
    pool.query(countSql, params),
    pool.query(dataSql, [...params, limit, offset]),
  ]);

  res.json({
    total: cRows[0]?.c || 0,
    page,
    limit,
    items: rows,
  });
});
