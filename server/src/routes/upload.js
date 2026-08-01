import { Router } from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import XLSX from "xlsx";
import { syncWorkbookFile } from "../excelSync.js";
import { broadcast } from "../events.js";
import { authRequired, requireRole, ROLES } from "../auth.js";
import { blockWhenLocked } from "./_shared.js";
import { clearCache } from "../cache.js";
import { logAudit } from "../audit.js";
import { HEADER_MAP, LICENSE_HEADER_MAP, LICENSE_SHEET_NAMES, normalizeHeader, resolveLicenseHeaderKey, resolvePayrollHeaderKey } from "../headerMap.js";

const uploadDir = process.env.UPLOAD_DIR || "./uploads";
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  // Keep the original name so re-uploading the same workbook overwrites
  // (and re-syncs) the same file rather than piling up duplicates.
  filename: (req, file, cb) => cb(null, file.originalname),
});
const upload = multer({ storage });

export const uploadRouter = Router();
uploadRouter.use(authRequired);

function toUploadRecord(name) {
  const full = path.resolve(uploadDir, name);
  const stat = fs.statSync(full);
  return {
    name,
    size: stat.size,
    updatedAt: stat.mtime.toISOString(),
  };
}

function scoreHeaderRow(row, kind) {
  const rules = kind === "licenses" ? LICENSE_HEADER_MAP : HEADER_MAP;
  const cells = (row || []).map((c) => normalizeHeader(c)).filter(Boolean);
  if (!cells.length) return 0;
  let score = 0;
  for (const rule of rules) {
    if (rule.tests.some((t) => cells.some((cell) => cell.includes(t)))) {
      score += 1;
    }
  }
  return score;
}

function detectHeaderIndex(rawRows, kind) {
  const windowRows = rawRows.slice(0, 30);
  let bestIndex = 0;
  let bestScore = -1;
  for (let i = 0; i < windowRows.length; i += 1) {
    const score = scoreHeaderRow(windowRows[i], kind);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return { index: bestIndex, score: bestScore };
}

uploadRouter.get("/files", async (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 1000);
  const offset = (page - 1) * limit;

  if (!fs.existsSync(uploadDir)) {
    return res.json({ total: 0, page, limit, items: [] });
  }

  const all = fs
    .readdirSync(uploadDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name)
    .filter((name) => /\.(xlsx|xls|xlsm|csv)$/i.test(name))
    .filter((name) => (q ? name.toLowerCase().includes(q) : true))
    .sort((a, b) => a.localeCompare(b))
    .map(toUploadRecord);

  const items = all.slice(offset, offset + limit);
  res.json({ total: all.length, page, limit, items });
});

uploadRouter.get("/files/preview", async (req, res) => {
  const name = String(req.query.name || "");
  if (!name) return res.status(400).json({ error: "name query is required" });

  const safe = path.basename(name);
  const target = path.resolve(uploadDir, safe);
  if (!target.startsWith(path.resolve(uploadDir))) {
    return res.status(400).json({ error: "Invalid file path" });
  }
  if (!fs.existsSync(target)) return res.status(404).json({ error: "File not found" });

  const wb = XLSX.readFile(target, { raw: true });
  const sheets = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const kind = LICENSE_SHEET_NAMES.includes(String(sheetName).toLowerCase().trim()) ? "licenses" : "month";
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" });
    const { index: headerIndex, score } = detectHeaderIndex(raw, kind);
    const headers = (raw[headerIndex] || []).map((h) => String(h ?? "").trim());
    const headerMeta = headers.map((h) => {
      const norm = normalizeHeader(h);
      const mappedKey = kind === "licenses" ? resolveLicenseHeaderKey(norm) : resolvePayrollHeaderKey(norm);
      return { raw: h, normalized: norm, mappedKey: mappedKey || null };
    });

    const sampleRowsRaw = raw.slice(headerIndex + 1).filter((r) => r.some((c) => String(c ?? "").trim())).slice(0, 8);
    const sampleRows = sampleRowsRaw.map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h || `column_${i + 1}`] = row[i] ?? "";
      });
      return obj;
    });

    sheets.push({
      sheetName,
      kind,
      headerIndex,
      headerScore: score,
      headers: headerMeta,
      sampleRows,
    });
  }

  res.json({
    file: {
      ...toUploadRecord(safe),
      path: safe,
    },
    sheets,
  });
});

uploadRouter.get("/files/:name/preview", async (req, res) => {
  const name = String(req.params.name || "");
  if (!name) return res.status(400).json({ error: "File name required" });

  const safe = path.basename(name);
  const target = path.resolve(uploadDir, safe);
  if (!target.startsWith(path.resolve(uploadDir))) {
    return res.status(400).json({ error: "Invalid file path" });
  }
  if (!fs.existsSync(target)) return res.status(404).json({ error: "File not found" });

  const wb = XLSX.readFile(target, { raw: true });
  const sheets = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const kind = LICENSE_SHEET_NAMES.includes(String(sheetName).toLowerCase().trim()) ? "licenses" : "month";
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" });
    const { index: headerIndex, score } = detectHeaderIndex(raw, kind);
    const headers = (raw[headerIndex] || []).map((h) => String(h ?? "").trim());
    const headerMeta = headers.map((h) => {
      const norm = normalizeHeader(h);
      const mappedKey = kind === "licenses" ? resolveLicenseHeaderKey(norm) : resolvePayrollHeaderKey(norm);
      return { raw: h, normalized: norm, mappedKey: mappedKey || null };
    });

    const sampleRowsRaw = raw.slice(headerIndex + 1).filter((r) => r.some((c) => String(c ?? "").trim())).slice(0, 8);
    const sampleRows = sampleRowsRaw.map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h || `column_${i + 1}`] = row[i] ?? "";
      });
      return obj;
    });

    sheets.push({
      sheetName,
      kind,
      headerIndex,
      headerScore: score,
      headers: headerMeta,
      sampleRows,
    });
  }

  res.json({
    file: {
      ...toUploadRecord(safe),
      path: safe,
    },
    sheets,
  });
});

uploadRouter.delete("/files/:name", requireRole(ROLES.ADMIN, ROLES.OPERATOR), async (req, res) => {
  const name = String(req.params.name || "");
  if (!name) return res.status(400).json({ error: "File name required" });
  const safe = path.basename(name);
  const target = path.resolve(uploadDir, safe);
  if (!target.startsWith(path.resolve(uploadDir))) {
    return res.status(400).json({ error: "Invalid file path" });
  }
  if (!fs.existsSync(target)) return res.status(404).json({ error: "File not found" });
  fs.unlinkSync(target);
  clearCache();
  await logAudit({ req, action: "upload.file.delete", entity: "upload_file", entityId: safe, filePath: target });
  res.json({ ok: true, name: safe });
});

// POST /api/upload  (multipart/form-data, field name "file")
uploadRouter.post("/", requireRole(ROLES.ADMIN, ROLES.OPERATOR), blockWhenLocked, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const filePath = path.resolve(req.file.path);
  try {
    const summary = await syncWorkbookFile(filePath);
    clearCache();
    await logAudit({ req, action: "upload.sync", entity: "workbook", entityId: req.file.originalname, filePath, details: summary });
    broadcast("sync", summary);
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/upload/batch  (multipart/form-data, field name "files")
uploadRouter.post("/batch", requireRole(ROLES.ADMIN, ROLES.OPERATOR), blockWhenLocked, upload.array("files", 30), async (req, res) => {
  const files = req.files;
  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: "No files uploaded" });
  }

  const results = [];
  for (const file of files) {
    const filePath = path.resolve(file.path);
    try {
      const summary = await syncWorkbookFile(filePath);
      results.push({ file: file.originalname, ok: true, summary });
      await logAudit({ req, action: "upload.sync", entity: "workbook", entityId: file.originalname, filePath, details: summary });
      broadcast("sync", summary);
    } catch (err) {
      results.push({ file: file.originalname, ok: false, error: err.message });
      broadcast("sync-error", { filePath, message: err.message });
    }
  }

  const succeeded = results.filter((r) => r.ok).length;
  const failed = results.length - succeeded;
  clearCache();
  return res.status(failed > 0 ? 207 : 200).json({
    ok: failed === 0,
    uploaded: results.length,
    succeeded,
    failed,
    results,
  });
});
