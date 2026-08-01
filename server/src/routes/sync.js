import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { pool } from "../db.js";
import { syncWorkbookFile } from "../excelSync.js";
import { broadcast } from "../events.js";
import { LICENSE_KEYS, PAYROLL_KEYS, normalizeHeader } from "../headerMap.js";
import { authRequired, requireRole, ROLES } from "../auth.js";
import { clearCache } from "../cache.js";
import { logAudit } from "../audit.js";
import { blockWhenLocked } from "./_shared.js";

export const syncRouter = Router();
syncRouter.use(authRequired);

const WORKBOOK_EXTS = new Set([".xlsx", ".xls", ".xlsm"]);
const CANONICAL_KEYS = new Set([...PAYROLL_KEYS, ...LICENSE_KEYS]);

function isValidCustomCanonicalKey(key) {
  return /^[A-Za-z][A-Za-z0-9_]{1,63}$/.test(key);
}

function listWorkbookFiles(uploadDir) {
  if (!fs.existsSync(uploadDir)) return [];
  return fs
    .readdirSync(uploadDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name)
    .filter((name) => WORKBOOK_EXTS.has(path.extname(name).toLowerCase()))
    .map((name) => path.resolve(uploadDir, name))
    .sort((a, b) => a.localeCompare(b));
}

async function runReprocess(uploadDir) {
  const files = listWorkbookFiles(uploadDir);
  if (files.length === 0) {
    return { status: 200, body: { ok: true, uploadDir, processed: 0, succeeded: 0, failed: 0, results: [] } };
  }

  const results = [];
  for (const filePath of files) {
    try {
      const summary = await syncWorkbookFile(filePath);
      results.push({ filePath, ok: true, summary });
      broadcast("sync", summary);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ filePath, ok: false, error: message });
      broadcast("sync-error", { filePath, message });
    }
  }

  const succeeded = results.filter((r) => r.ok).length;
  const failed = results.length - succeeded;
  clearCache();
  return {
    status: failed ? 207 : 200,
    body: {
      ok: failed === 0,
      uploadDir,
      processed: results.length,
      succeeded,
      failed,
      results,
    },
  };
}

// GET /api/sync/log?limit=20 — recent sync history (audit trail)
syncRouter.get("/log", async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 200);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const offset = (page - 1) * limit;
  const status = String(req.query.status || "").trim();
  const file = String(req.query.file || "").trim();

  const clauses = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    clauses.push(sql.replace("?", `$${params.length}`));
  };
  if (status) add("status = ?", status);
  if (file) add("file_path ILIKE ?", `%${file}%`);
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const [{ rows: countRows }, { rows }] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS c FROM sync_log ${where}`, params),
    pool.query(
      `SELECT * FROM sync_log ${where} ORDER BY synced_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);

  res.json({ total: countRows[0]?.c || 0, page, limit, items: rows });
});

// GET /api/sync/header-aliases
syncRouter.get("/header-aliases", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT alias_raw AS alias, alias_norm, canonical_key AS "canonicalKey", updated_at
     FROM header_aliases
     ORDER BY updated_at DESC, alias_raw ASC`
  );
  res.json(rows);
});

// GET /api/sync/unmapped-headers?limit=50
syncRouter.get("/unmapped-headers", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const { rows } = await pool.query(
    `SELECT header_raw AS header,
            header_norm,
            sheet_name AS "sheetName",
            sheet_kind AS kind,
            source_file AS "sourceFile",
            seen_count AS "seenCount",
            last_seen_at AS "lastSeenAt"
     FROM observed_headers
     WHERE mapped_key IS NULL
     ORDER BY last_seen_at DESC
     LIMIT $1`,
    [limit]
  );
  res.json(rows);
});

// GET /api/sync/observed-headers?limit=200
syncRouter.get("/observed-headers", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 200, 500);
  const { rows } = await pool.query(
    `SELECT header_raw AS header,
            header_norm,
            sheet_name AS "sheetName",
            sheet_kind AS kind,
            source_file AS "sourceFile",
            mapped_key AS "mappedKey",
            seen_count AS "seenCount",
            last_seen_at AS "lastSeenAt"
     FROM observed_headers
     ORDER BY last_seen_at DESC
     LIMIT $1`,
    [limit]
  );
  res.json(rows);
});

// POST /api/sync/header-aliases
// body: { alias: string, canonicalKey: string }
syncRouter.post("/header-aliases", requireRole(ROLES.ADMIN, ROLES.OPERATOR), async (req, res) => {
  const alias = String(req.body?.alias ?? "").trim();
  const canonicalKey = String(req.body?.canonicalKey ?? "").trim();
  const kind = String(req.body?.kind ?? "month").trim().toLowerCase();

  if (!alias) return res.status(400).json({ error: "alias is required" });
  if (!["month", "licenses"].includes(kind)) {
    return res.status(400).json({ error: "kind must be 'month' or 'licenses'" });
  }

  if (kind === "licenses" && !LICENSE_KEYS.includes(canonicalKey)) {
    return res.status(400).json({ error: `For licenses, canonicalKey must be one of: ${LICENSE_KEYS.join(", ")}` });
  }

  if (kind === "month" && !CANONICAL_KEYS.has(canonicalKey) && !isValidCustomCanonicalKey(canonicalKey)) {
    return res.status(400).json({ error: `canonicalKey must be one of: ${[...CANONICAL_KEYS].join(", ")}` });
  }

  const aliasNorm = normalizeHeader(alias);
  await pool.query(
    `INSERT INTO header_aliases (alias_norm, alias_raw, canonical_key, updated_at)
     VALUES ($1,$2,$3,now())
     ON CONFLICT (alias_norm) DO UPDATE
       SET alias_raw = EXCLUDED.alias_raw,
           canonical_key = EXCLUDED.canonical_key,
           updated_at = now()`,
    [aliasNorm, alias, canonicalKey]
  );

  await pool.query(
    `UPDATE observed_headers
     SET mapped_key = $2
     WHERE header_norm = $1`,
    [aliasNorm, canonicalKey]
  );

  await logAudit({ req, action: "header.alias.save", entity: "header_alias", entityId: aliasNorm, details: { alias, canonicalKey } });

  res.json({ ok: true, alias, aliasNorm, canonicalKey });
});

// POST /api/sync/reprocess-uploads
// Re-sync every workbook currently present in UPLOAD_DIR.
syncRouter.post("/reprocess-uploads", requireRole(ROLES.ADMIN, ROLES.OPERATOR), blockWhenLocked, async (req, res) => {
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || "./uploads");
  const result = await runReprocess(uploadDir);
  await logAudit({ req, action: "upload.reprocess", entity: "workbook", details: { processed: result.body.processed, failed: result.body.failed } });
  return res.status(result.status).json(result.body);
});

// GET /api/sync/reprocess-uploads
// Browser-friendly route. Use ?run=1 to execute.
syncRouter.get("/reprocess-uploads", requireRole(ROLES.ADMIN, ROLES.OPERATOR), blockWhenLocked, async (req, res) => {
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || "./uploads");
  const shouldRun = String(req.query.run || "") === "1";
  if (!shouldRun) {
    return res.json({
      ok: true,
      message: "Use POST /api/sync/reprocess-uploads or open this URL with ?run=1",
      runUrl: "/api/sync/reprocess-uploads?run=1",
      uploadDir,
    });
  }
  const result = await runReprocess(uploadDir);
  return res.status(result.status).json(result.body);
});
