import fs from "node:fs";
import XLSX from "xlsx";
import { pool } from "./db.js";
import { recomputeEmployeeActiveStatus } from "./employeePolicy.js";
import {
  mapRow,
  mapLicenseRow,
  HEADER_MAP,
  LICENSE_HEADER_MAP,
  PAYROLL_KEYS,
  LICENSE_KEYS,
  normalizeHeader,
  resolvePayrollHeaderKey,
  resolveLicenseHeaderKey,
  LICENSE_SHEET_NAMES,
} from "./headerMap.js";

const isLicenseSheet = (name) => LICENSE_SHEET_NAMES.includes(String(name).toLowerCase().trim());

function shouldSkipPayrollRow(row) {
  const idText = String(row.id ?? "").toLowerCase().trim();
  const nameText = String(row.name ?? "").toLowerCase().trim();
  const combined = `${idText} ${nameText}`;

  const looksLikeSummary = /\b(summary|subtotal|grand total)\b/.test(combined);
  const looksLikeTotalsLine =
    /\b(total employees?|total gross|gross salary|total net|total pf|total deduction|employees paid|employees pending)\b/.test(
      combined
    );

  // Common footer/summary rows from payroll exports often carry labels
  // in the ID/Name column but no valid role/department identity.
  if ((looksLikeSummary || looksLikeTotalsLine) && row.dept === "Unassigned") {
    return true;
  }

  return false;
}

function scoreHeaderRow(row, rules) {
  const cells = (row ?? []).map((c) => normalizeHeader(c)).filter(Boolean);
  if (!cells.length) return 0;

  let score = 0;
  for (const rule of rules) {
    if (rule.tests.some((t) => cells.some((cell) => cell.includes(t)))) {
      score += 1;
    }
  }
  return score;
}

async function loadHeaderAliases(client) {
  const { rows } = await client.query(`SELECT alias_norm, canonical_key FROM header_aliases`);
  const payroll = new Map();
  const licenses = new Map();
  for (const row of rows) {
    if (!LICENSE_KEYS.includes(row.canonical_key)) payroll.set(row.alias_norm, row.canonical_key);
    if (LICENSE_KEYS.includes(row.canonical_key)) licenses.set(row.alias_norm, row.canonical_key);
  }
  return { payroll, licenses };
}

function resolveObservedHeader(norm, kind, aliases) {
  if (kind === "licenses") return resolveLicenseHeaderKey(norm, aliases.licenses) ?? null;
  return resolvePayrollHeaderKey(norm, aliases.payroll) ?? null;
}

async function captureObservedHeaders(client, { headers, sheetName, sourceFile, kind, aliases }) {
  for (const h of headers) {
    const raw = String(h ?? "").trim();
    const norm = normalizeHeader(raw);
    if (!norm) continue;
    const mappedKey = resolveObservedHeader(norm, kind, aliases);
    await client.query(
      `INSERT INTO observed_headers
        (header_norm, header_raw, sheet_name, sheet_kind, source_file, mapped_key, seen_count, first_seen_at, last_seen_at)
       VALUES ($1,$2,$3,$4,$5,$6,1,now(),now())
       ON CONFLICT (header_norm) DO UPDATE
         SET header_raw = EXCLUDED.header_raw,
             sheet_name = EXCLUDED.sheet_name,
             sheet_kind = EXCLUDED.sheet_kind,
             source_file = EXCLUDED.source_file,
             mapped_key = EXCLUDED.mapped_key,
             seen_count = observed_headers.seen_count + 1,
             last_seen_at = now()`,
      [norm, raw || norm, sheetName, kind, sourceFile, mappedKey]
    );
  }
}

function detectHeaderRowIndex(rawRows, rules) {
  const searchWindow = rawRows.slice(0, 25);
  let bestIndex = 0;
  let bestScore = -1;

  for (let i = 0; i < searchWindow.length; i += 1) {
    const score = scoreHeaderRow(searchWindow[i], rules);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return { bestIndex, bestScore };
}

function sheetToRows(sheet, kind = "month") {
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true });
  const rules = kind === "licenses" ? LICENSE_HEADER_MAP : HEADER_MAP;
  const { bestIndex, bestScore } = detectHeaderRowIndex(raw, rules);
  const minScore = kind === "licenses" ? 1 : 2;
  const headerIndex = bestScore >= minScore ? bestIndex : 0;
  const headers = raw[headerIndex] ?? [];
  const data = raw
    .slice(headerIndex + 1)
    .filter((r) => r.length && r.some((c) => c !== undefined && c !== ""));
  return { headers, data };
}

async function syncMonthSheet(client, monthLabel, sheet, sourceFile, aliases) {
  const { headers, data } = sheetToRows(sheet, "month");
  await captureObservedHeaders(client, { headers, sheetName: monthLabel, sourceFile, kind: "month", aliases });
  const rows = data.map((r) => mapRow(r, headers, aliases.payroll)).filter((row) => !shouldSkipPayrollRow(row));

  for (const r of rows) {
    const employeeId = String(r.id ?? "").trim();
    if (!employeeId) continue;
    await client.query(
      `INSERT INTO employees
        (employee_id, name, dept, role, active, first_seen_month, last_seen_month, first_seen_at, last_seen_at, updated_at)
       VALUES ($1,$2,$3,$4,true,$5,$5,now(),now(),now())
       ON CONFLICT (employee_id) DO UPDATE
         SET name = EXCLUDED.name,
             dept = EXCLUDED.dept,
             role = EXCLUDED.role,
             active = true,
             last_seen_month = EXCLUDED.last_seen_month,
             last_seen_at = now(),
             updated_at = now()`,
      [employeeId, r.name ?? null, r.dept ?? null, r.role ?? null, monthLabel]
    );
  }

  await client.query(`DELETE FROM payroll_rows WHERE month_label = $1`, [monthLabel]);
  await client.query(
    `INSERT INTO months (label, sheet_name, source_file, row_count, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (label) DO UPDATE
       SET sheet_name = EXCLUDED.sheet_name,
           source_file = EXCLUDED.source_file,
           row_count = EXCLUDED.row_count,
           updated_at = now()`,
    [monthLabel, monthLabel, sourceFile, rows.length]
  );

  for (const r of rows) {
    await client.query(
      `INSERT INTO payroll_rows
        (month_label, employee_id, name, dept, role, basic, hra, da, allow, gross,
         pf, tax, other_ded, deductions, net, total_days, present_days, lop_days, paid_leave, casual_leave,
         ot_hours, ot_amount, payment_status, bank_account_masked, extra_fields)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25::jsonb)`,
      [
        monthLabel, String(r.id), r.name ?? null, r.dept ?? null, r.role ?? null,
        r.basic ?? 0, r.hra ?? 0, r.da ?? 0, r.allow ?? 0, r.gross ?? 0,
        r.pf ?? 0, r.tax ?? 0, r.otherDed ?? 0, r.deductions ?? 0, r.net ?? 0,
        r.totalDays ?? null, r.presentDays ?? null, r.lopDays ?? null, r.paidLeave ?? null, r.casualLeave ?? null,
        r.otHours ?? null, r.otAmount ?? null, r.paymentStatus ?? null, r.bankAccountMasked ?? null,
        JSON.stringify(r.extraFields || {}),
      ]
    );

    const employeeId = String(r.id ?? "").trim();
    if (!employeeId) continue;
    await client.query(
      `INSERT INTO employee_history
        (employee_id, month_label, name, dept, role, gross, deductions, net, present_days, lop_days, payment_status, bank_account_masked, source_file, captured_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now(),now())
       ON CONFLICT (employee_id, month_label) DO UPDATE
         SET name = EXCLUDED.name,
             dept = EXCLUDED.dept,
             role = EXCLUDED.role,
             gross = EXCLUDED.gross,
             deductions = EXCLUDED.deductions,
             net = EXCLUDED.net,
             present_days = EXCLUDED.present_days,
             lop_days = EXCLUDED.lop_days,
             payment_status = EXCLUDED.payment_status,
             bank_account_masked = EXCLUDED.bank_account_masked,
             source_file = EXCLUDED.source_file,
             updated_at = now()`,
      [
        employeeId,
        monthLabel,
        r.name ?? null,
        r.dept ?? null,
        r.role ?? null,
        r.gross ?? 0,
        r.deductions ?? 0,
        r.net ?? 0,
        r.presentDays ?? null,
        r.lopDays ?? null,
        r.paymentStatus ?? null,
        r.bankAccountMasked ?? null,
        sourceFile,
      ]
    );
  }
  return rows.length;
}

async function syncLicenseSheet(client, sheet, sourceFile, sheetName, aliases) {
  const { headers, data } = sheetToRows(sheet, "licenses");
  await captureObservedHeaders(client, { headers, sheetName, sourceFile, kind: "licenses", aliases });
  const rows = data.map((r) => mapLicenseRow(r, headers, aliases.licenses));
  for (const r of rows) {
    const key = `${r.employeeId ?? r.employeeName ?? "row"}-${r.type ?? ""}-${r.expiryDate ?? ""}`;
    await client.query(
      `INSERT INTO licenses (key, employee_id, employee_name, type, issue_date, expiry_date, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6, now())
       ON CONFLICT (key) DO UPDATE
         SET employee_id = EXCLUDED.employee_id,
             employee_name = EXCLUDED.employee_name,
             type = EXCLUDED.type,
             issue_date = EXCLUDED.issue_date,
             expiry_date = EXCLUDED.expiry_date,
             updated_at = now()`,
      [key, r.employeeId ?? null, r.employeeName ?? null, r.type ?? null, r.issueDate ?? null, r.expiryDate ?? null]
    );
  }
  return rows.length;
}

/** Reads a workbook from disk and syncs every sheet into Postgres.
 *  - Each ordinary sheet name becomes a "month" (full replace: sheet rows
 *    entirely overwrite whatever was stored for that label before, so
 *    edits and deletions made in Excel are reflected, not just additions).
 *  - A sheet named "Licenses"/"Certifications" (case-insensitive) is
 *    treated as the certification register instead of a month.
 *  Returns a summary object describing what changed. */
export async function syncWorkbookFile(filePath) {
  const client = await pool.connect();
  const summary = { filePath, sheets: [], status: "ok", message: null };
  try {
    const buf = fs.readFileSync(filePath);
    const wb = XLSX.read(buf, { type: "buffer" });

    await client.query("BEGIN");
    const aliases = await loadHeaderAliases(client);
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      if (!sheet) continue;
      if (isLicenseSheet(sheetName)) {
        const count = await syncLicenseSheet(client, sheet, filePath, sheetName, aliases);
        summary.sheets.push({ sheetName, kind: "licenses", rows: count });
      } else {
        const count = await syncMonthSheet(client, sheetName, sheet, filePath, aliases);
        summary.sheets.push({ sheetName, kind: "month", rows: count });
      }
    }
    summary.employeeStatus = await recomputeEmployeeActiveStatus(client);
    await client.query("COMMIT");

    await pool.query(
      `INSERT INTO sync_log (file_path, status, sheets_synced, message) VALUES ($1,$2,$3,$4)`,
      [filePath, "ok", summary.sheets.length, null]
    );
  } catch (err) {
    await client.query("ROLLBACK");
    summary.status = "error";
    summary.message = err.message;
    await pool.query(
      `INSERT INTO sync_log (file_path, status, sheets_synced, message) VALUES ($1,$2,$3,$4)`,
      [filePath, "error", 0, err.message]
    );
    throw err;
  } finally {
    client.release();
  }
  return summary;
}
