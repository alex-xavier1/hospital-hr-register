import { useState } from "react";
import { Eye, FileSpreadsheet, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import { Panel } from "@/components/ui/Panel";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { F_MONO, F_SANS, F_SERIF, GOLD, INK, LINE, MUTE, PAPER, RUST, SAGE, SAGE_SOFT, TEAL } from "@/lib/constants";
import { fetchUploadedFilePreview, type UploadedFilePreview } from "@/lib/api";

const FIELD_OPTIONS = [
  "id",
  "name",
  "dept",
  "role",
  "basic",
  "hra",
  "da",
  "allow",
  "gross",
  "pf",
  "tax",
  "otherDed",
  "deductions",
  "net",
  "totalDays",
  "presentDays",
  "lopDays",
  "paidLeave",
  "casualLeave",
  "otHours",
  "otAmount",
  "paymentStatus",
  "bankAccountMasked",
  "employeeId",
  "employeeName",
  "type",
  "issueDate",
  "expiryDate",
] as const;

const LICENSE_SHEET_NAMES = new Set(["licenses", "certifications", "license register", "certs"]);

const PAYROLL_TESTS = [
  "employee id", "emp id", "emp code", "employee no", "employee number", "staff id",
  "employee name", "department", "dept", "designation", "role", "basic", "hra", "da",
  "allowance", "gross", "pf", "tax", "deduction", "net", "total days", "present days", "lop", "ot hours", "ot amount",
  "paid leave", "casual leave", "payment status", "bank a/c (masked)", "bank account masked",
];

const LICENSE_TESTS = ["employee id", "employee name", "license type", "certification", "issue date", "expiry date", "valid till"];

function normalizeHeader(v: unknown) {
  return String(v ?? "").toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
}

function isAutoMappedHeader(norm: string, kind: "month" | "licenses", aliasLookup: Map<string, string>) {
  if (!norm) return true;
  if (aliasLookup.has(norm)) return true;
  const tests = kind === "licenses" ? LICENSE_TESTS : PAYROLL_TESTS;
  return tests.some((t) => norm.includes(t));
}

function scoreHeaderRow(row: unknown[], kind: "month" | "licenses") {
  const tests = kind === "licenses" ? LICENSE_TESTS : PAYROLL_TESTS;
  const cells = (row || []).map((c) => normalizeHeader(c)).filter(Boolean);
  return tests.reduce((acc, t) => acc + (cells.some((c) => c.includes(t)) ? 1 : 0), 0);
}

interface LibraryTabProps {
  order: string[];
  onAdd: (files: File[]) => void;
  onDelete: (label: string) => void;
  onRemoveUploadedFile: (name: string) => void;
  onSample: () => void;
  onReprocess: () => void;
  onAddHeaderAlias: (alias: string, canonicalKey: string, kind: "month" | "licenses") => void;
  headerAliases: Array<{ alias: string; canonicalKey: string }>;
  unmappedHeaders: Array<{ header: string; sheetName: string | null; kind: "month" | "licenses"; seenCount: number }>;
  observedHeaders: Array<{ header: string; sheetName: string | null; kind: "month" | "licenses"; mappedKey: string | null; seenCount: number; sourceFile: string | null }>;
  uploadedFiles: Array<{ name: string; size: number; updatedAt: string }>;
  role: "hr_admin" | "payroll_operator" | "auditor";
  canOperate: boolean;
  isAdmin: boolean;
  hasSample: boolean;
  busy: boolean;
  error: string | null;
}

export function LibraryTab({
  order,
  onAdd,
  onDelete,
  onRemoveUploadedFile,
  onSample,
  onReprocess,
  onAddHeaderAlias,
  headerAliases,
  unmappedHeaders,
  observedHeaders,
  uploadedFiles,
  role,
  canOperate,
  isAdmin,
  hasSample,
  busy,
  error,
}: LibraryTabProps) {
  type SectionKey = "ingest" | "vault" | "mapping" | "months";
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadUnmapped, setUploadUnmapped] = useState<Array<{ header: string; sheetName: string; kind: "month" | "licenses"; seenCount: number }>>([]);
  const [alias, setAlias] = useState("");
  const [kind, setKind] = useState<"month" | "licenses">("month");
  const [canonicalKey, setCanonicalKey] = useState<string>("id");
  const [customCanonicalKey, setCustomCanonicalKey] = useState("");
  const [useCustomKey, setUseCustomKey] = useState(false);
  const [section, setSection] = useState<SectionKey>("ingest");
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<UploadedFilePreview | null>(null);
  const latestMonth = order[order.length - 1] || "Not synced yet";
  const readiness = Math.max(30, 100 - Math.min(70, unmappedHeaders.length * 4));

  const submit = () => {
    if (pendingFiles.length > 0) {
      onAdd(pendingFiles);
      setPendingFiles([]);
      setUploadUnmapped([]);
    }
  };

  const inspectFilesForUnmappedHeaders = async (files: File[]) => {
    if (!files.length) {
      setUploadUnmapped([]);
      return;
    }

    const aliasLookup = new Map(headerAliases.map((m) => [normalizeHeader(m.alias), m.canonicalKey]));
    const found = new Map<string, { header: string; sheetName: string; kind: "month" | "licenses"; seenCount: number }>();

    for (const file of files) {
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const sheetKind: "month" | "licenses" = LICENSE_SHEET_NAMES.has(sheetName.toLowerCase().trim()) ? "licenses" : "month";
          const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true }) as unknown[][];
          const windowRows = raw.slice(0, 25);
          let bestIndex = 0;
          let bestScore = -1;
          for (let i = 0; i < windowRows.length; i += 1) {
            const score = scoreHeaderRow(windowRows[i], sheetKind);
            if (score > bestScore) {
              bestScore = score;
              bestIndex = i;
            }
          }

          const headers = raw[bestIndex] || [];
          for (const h of headers) {
            const rawHeader = String(h ?? "").trim();
            const norm = normalizeHeader(rawHeader);
            if (!norm) continue;
            if (isAutoMappedHeader(norm, sheetKind, aliasLookup)) continue;

            const key = `${sheetKind}|${norm}`;
            const prev = found.get(key);
            if (prev) {
              prev.seenCount += 1;
            } else {
              found.set(key, {
                header: rawHeader || norm,
                sheetName,
                kind: sheetKind,
                seenCount: 1,
              });
            }
          }
        }
      } catch {
        // Ignore parse failures here; upload flow still handles backend errors.
      }
    }

    setUploadUnmapped([...found.values()].sort((a, b) => b.seenCount - a.seenCount));
  };

  const addSelectedFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const incoming = Array.from(list);
    const next = [...pendingFiles];
    for (const file of incoming) {
      if (!next.some((f) => f.name === file.name && f.size === file.size)) {
        next.push(file);
      }
    }
    setPendingFiles(next);
    void inspectFilesForUnmappedHeaders(next);
  };

  const removePending = (index: number) => {
    const next = pendingFiles.filter((_, i) => i !== index);
    setPendingFiles(next);
    void inspectFilesForUnmappedHeaders(next);
  };

  const confirmDeleteMonth = (label: string) => {
    const ok = window.confirm(`Delete month \"${label}\" from the database? This cannot be undone.`);
    if (!ok) return;
    onDelete(label);
  };

  const confirmDeleteUploadedFile = (name: string) => {
    const ok = window.confirm(`Delete uploaded file \"${name}\" from server storage?`);
    if (!ok) return;
    onRemoveUploadedFile(name);
  };

  const openPreview = async (name: string) => {
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const data = await fetchUploadedFilePreview(name);
      setPreviewData(data);
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Could not load preview");
    } finally {
      setPreviewBusy(false);
    }
  };

  const saveAlias = () => {
    if (!alias.trim()) return;
    const effectiveKey = useCustomKey || canonicalKey === "__custom__" ? customCanonicalKey.trim() : canonicalKey;
    if (!effectiveKey) return;
    onAddHeaderAlias(alias.trim(), effectiveKey, kind);
    const normalized = normalizeHeader(alias.trim());
    setUploadUnmapped((prev) => prev.filter((h) => !(normalizeHeader(h.header) === normalized && h.kind === kind)));
    setAlias("");
    setCustomCanonicalKey("");
    setUseCustomKey(false);
  };

  const fieldOptions = kind === "licenses"
    ? FIELD_OPTIONS.filter((k) => ["employeeId", "employeeName", "type", "issueDate", "expiryDate"].includes(k))
    : FIELD_OPTIONS;

  return (
    <div>
      {!canOperate && (
        <Panel style={{ padding: 14 }} className="mb-4">
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide">Read-only access</div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mt-1">
            Your role ({role}) can view data, but upload, reprocess, mapping changes, and delete actions are restricted to admin/operator roles.
          </div>
        </Panel>
      )}

      <Panel style={{ padding: 12 }} className="mb-6">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setSection("ingest")} className="interactive-lift px-3 py-2 rounded-xl" style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${section === "ingest" ? TEAL : LINE}`, background: section === "ingest" ? "linear-gradient(135deg, rgba(8,75,87,0.18), rgba(13,122,119,0.18))" : "#fff", color: section === "ingest" ? TEAL : MUTE }}>Ingestion</button>
          <button onClick={() => setSection("vault")} className="interactive-lift px-3 py-2 rounded-xl" style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${section === "vault" ? TEAL : LINE}`, background: section === "vault" ? "linear-gradient(135deg, rgba(8,75,87,0.18), rgba(13,122,119,0.18))" : "#fff", color: section === "vault" ? TEAL : MUTE }}>Upload Vault</button>
          <button onClick={() => setSection("mapping")} className="interactive-lift px-3 py-2 rounded-xl" style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${section === "mapping" ? TEAL : LINE}`, background: section === "mapping" ? "linear-gradient(135deg, rgba(8,75,87,0.18), rgba(13,122,119,0.18))" : "#fff", color: section === "mapping" ? TEAL : MUTE }}>Header Mapping</button>
          <button onClick={() => setSection("months")} className="interactive-lift px-3 py-2 rounded-xl" style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${section === "months" ? TEAL : LINE}`, background: section === "months" ? "linear-gradient(135deg, rgba(8,75,87,0.18), rgba(13,122,119,0.18))" : "#fff", color: section === "months" ? TEAL : MUTE }}>Month Library</button>
        </div>
      </Panel>

      <div key={section} className="section-enter">
      {section === "ingest" && <>
      <Panel className="mb-6 overflow-hidden" style={{ padding: 0 }}>
        <div
          style={{
            background: "linear-gradient(120deg, rgba(8,75,87,0.94), rgba(13,122,119,0.92))",
            color: "#EAF7F6",
            borderBottom: `1px solid rgba(255,255,255,0.18)`,
          }}
          className="px-5 py-4 md:px-6"
        >
          <Eyebrow color="#CDEDEA">Mission runway</Eyebrow>
          <div style={{ fontFamily: F_SERIF, fontSize: 24 }} className="mt-1">
            Monthly payroll operations engine
          </div>
          <div style={{ fontFamily: F_SANS, fontSize: 13 }} className="mt-1 opacity-90">
            Upload, normalize, validate, and reconcile in one continuous workflow.
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 p-4 md:p-5">
          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
            <Eyebrow>Latest cycle</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 22, color: INK }} className="mt-1">
              {latestMonth}
            </div>
          </div>
          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
            <Eyebrow>Header intelligence</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 22, color: INK }} className="mt-1">
              {headerAliases.length}
            </div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>saved mapping rules</div>
          </div>
          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl p-3.5">
            <Eyebrow>Readiness score</Eyebrow>
            <div style={{ fontFamily: F_SERIF, fontSize: 22, color: readiness >= 80 ? SAGE : readiness >= 60 ? GOLD : RUST }} className="mt-1">
              {readiness}%
            </div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
              based on unmapped input volatility
            </div>
          </div>
        </div>
      </Panel>

      <Panel style={{ padding: 24 }} className="mb-6">
        <Eyebrow color={GOLD}>Upload workbook</Eyebrow>
        <div style={{ fontFamily: F_SERIF, fontSize: 20, color: INK }} className="mt-1 mb-4">
          HRO Operations Console
        </div>
        <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mb-3">
          One workbook can include multiple month sheets. Sync once, then reconcile and export without manual stitching.
        </div>
        <div className="flex flex-col md:flex-row gap-3 items-stretch">
          <label
            htmlFor="month-file"
            style={{
              border: `1.5px dashed ${pendingFiles.length ? SAGE : LINE}`,
              background: pendingFiles.length ? SAGE_SOFT : PAPER,
              cursor: "pointer",
              fontFamily: F_SANS,
              fontSize: 13,
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded"
          >
            {pendingFiles.length ? <FileSpreadsheet size={16} color={SAGE} /> : <Upload size={16} color={MUTE} />}
            {pendingFiles.length ? `${pendingFiles.length} file${pendingFiles.length === 1 ? "" : "s"} selected` : "Choose .xlsx / .xls / .xlsm / .csv"}
            <input
              id="month-file"
              type="file"
              multiple
              accept=".xlsx,.xls,.xlsm,.csv"
              className="hidden"
              disabled={!canOperate}
              onChange={(e) => addSelectedFiles(e.target.files)}
            />
          </label>
          <button
            onClick={submit}
            disabled={!canOperate || !pendingFiles.length || busy}
            style={{
              fontFamily: F_MONO,
              fontSize: 12,
              background: TEAL,
              color: "#FBF9F4",
              opacity: !canOperate || !pendingFiles.length ? 0.4 : 1,
            }}
            className="px-4 py-2.5 rounded uppercase tracking-wide flex items-center gap-2"
          >
            <Plus size={14} /> Sync selected files
          </button>
          <button
            onClick={onReprocess}
            disabled={!canOperate || busy}
            style={{
              fontFamily: F_MONO,
              fontSize: 12,
              color: TEAL,
              border: `1px solid ${TEAL}`,
              opacity: !canOperate || busy ? 0.5 : 1,
            }}
            className="px-4 py-2.5 rounded uppercase tracking-wide flex items-center gap-2"
          >
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> Reprocess uploads
          </button>
        </div>

        {pendingFiles.length > 0 && (
          <div className="mt-3" style={{ border: `1px solid ${LINE}` }}>
            {pendingFiles.map((file, idx) => (
              <div key={`${file.name}-${idx}`} className="flex items-center justify-between px-3 py-2" style={{ borderBottom: idx < pendingFiles.length - 1 ? `1px solid ${LINE}` : "none" }}>
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{file.name}</div>
                <button
                  onClick={() => removePending(idx)}
                  disabled={!canOperate}
                  style={{ fontFamily: F_MONO, fontSize: 11, color: RUST, border: `1px solid ${RUST}` }}
                  className="px-2 py-1 rounded uppercase tracking-wide"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div style={{ color: RUST, fontFamily: F_SANS, fontSize: 13 }} className="mt-3">
            {error}
          </div>
        )}

        {!hasSample && (
          <button
            onClick={onSample}
            disabled={!canOperate}
            style={{ fontFamily: F_MONO, fontSize: 12, color: TEAL, border: `1px solid ${TEAL}` }}
            className="mt-4 px-3.5 py-2 rounded uppercase tracking-wide"
          >
            Or load 3 months of sample hospital data
          </button>
        )}

        <div style={{ fontFamily: F_SANS, fontSize: 12, color: MUTE }} className="mt-3">
          You can upload one workbook with multiple month sheets (for example, January and February in separate sheets).
          Every non-license sheet name becomes a month automatically.
        </div>

        <div style={{ fontFamily: F_SANS, fontSize: 12, color: MUTE }} className="mt-2">
          Columns are matched automatically: Employee ID, Name, Department, Designation, Basic, HRA, DA, Allowances,
          PF, Tax, Deductions, Net Salary, plus Total/Present/LOP days and OT if present.
        </div>

        {uploadUnmapped.length > 0 && (
          <div className="mt-4 rounded-xl p-3.5" style={{ border: `1px solid ${LINE}`, background: "#FBFFFE" }}>
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: TEAL }} className="uppercase tracking-wide mb-1">
              Map Before Syncing
            </div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mb-3">
              We found {uploadUnmapped.length} unmapped header{uploadUnmapped.length === 1 ? "" : "s"} in selected files. Map now to avoid incorrect ingestion.
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              {uploadUnmapped.slice(0, 14).map((h) => (
                <button
                  key={`${h.kind}-${h.sheetName}-${h.header}`}
                  onClick={() => {
                    setAlias(h.header);
                    setKind(h.kind);
                    setSection("mapping");
                  }}
                  className="px-2.5 py-1.5 rounded"
                  style={{ fontFamily: F_SANS, fontSize: 12, border: `1px solid ${LINE}`, color: "#3E4D61" }}
                  title={`${h.sheetName} (${h.kind})`}
                >
                  {h.header}
                </button>
              ))}
            </div>
            <button
              onClick={() => setSection("mapping")}
              disabled={!canOperate}
              className="px-3 py-2 rounded-lg"
              style={{ fontFamily: F_MONO, fontSize: 11, border: `1px solid ${TEAL}`, color: TEAL }}
            >
              Open Mapping Section
            </button>
          </div>
        )}
      </Panel>

      </>}

      {section === "vault" && <Panel style={{ padding: 24 }} className="mb-6">
        <Eyebrow color={GOLD}>Uploaded files vault</Eyebrow>
        <div style={{ fontFamily: F_SERIF, fontSize: 18, color: INK }} className="mt-1 mb-3">
          Manage synced upload files
        </div>
        {uploadedFiles.length === 0 ? (
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>No uploaded files in server storage yet.</div>
        ) : (
          <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl overflow-hidden">
            {uploadedFiles.map((f, idx) => (
              <div key={f.name} className="flex items-center justify-between px-3 py-2.5" style={{ borderBottom: idx < uploadedFiles.length - 1 ? `1px solid ${LINE}` : "none" }}>
                <div>
                  <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{f.name}</div>
                  <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>
                    {(f.size / 1024).toFixed(1)} KB | {new Date(f.updatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openPreview(f.name)}
                    disabled={previewBusy}
                    style={{ fontFamily: F_MONO, fontSize: 11, color: TEAL, border: `1px solid ${TEAL}`, opacity: previewBusy ? 0.5 : 1 }}
                    className="px-2 py-1 rounded uppercase tracking-wide flex items-center gap-1"
                  >
                    <Eye size={12} /> Preview
                  </button>
                  <button
                    onClick={() => confirmDeleteUploadedFile(f.name)}
                    disabled={!canOperate || busy}
                    style={{ fontFamily: F_MONO, fontSize: 11, color: RUST, border: `1px solid ${RUST}`, opacity: busy ? 0.5 : 1 }}
                    className="px-2 py-1 rounded uppercase tracking-wide"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {previewError && (
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: RUST }} className="mt-3">
            {previewError}
          </div>
        )}

        {previewData && (
          <div className="mt-4" style={{ border: `1px solid ${LINE}` }}>
            <div className="flex items-center justify-between px-3 py-2.5" style={{ borderBottom: `1px solid ${LINE}` }}>
              <div>
                <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide">Preview</div>
                <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{previewData.file.name}</div>
              </div>
              <button
                onClick={() => setPreviewData(null)}
                style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE, border: `1px solid ${LINE}` }}
                className="px-2 py-1 rounded uppercase tracking-wide"
              >
                Close
              </button>
            </div>

            <div className="p-3 space-y-3">
              {previewData.sheets.map((s) => (
                <div key={s.sheetName} style={{ border: `1px solid ${LINE}` }} className="rounded-lg overflow-hidden">
                  <div className="px-3 py-2" style={{ borderBottom: `1px solid ${LINE}`, background: "#FAFCFF" }}>
                    <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>
                      {s.sheetName} <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>({s.kind})</span>
                    </div>
                    <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>
                      Header row index: {s.headerIndex + 1} | Match score: {s.headerScore}
                    </div>
                  </div>

                  <div className="px-3 py-2" style={{ borderBottom: `1px solid ${LINE}` }}>
                    <div style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }} className="uppercase tracking-wide mb-1">Detected headers</div>
                    <div className="flex flex-wrap gap-2">
                      {s.headers.map((h, i) => (
                        <span key={`${h.raw}-${i}`} style={{ fontFamily: F_SANS, fontSize: 12, border: `1px solid ${LINE}`, color: h.mappedKey ? SAGE : RUST }} className="px-2 py-1 rounded">
                          {h.raw || "(blank)"} {h.mappedKey ? `-> ${h.mappedKey}` : "-> unmapped"}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 overflow-x-auto">
                    {s.sampleRows.length === 0 ? (
                      <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>No data rows found below detected header.</div>
                    ) : (
                      <table className="min-w-[720px] w-full" style={{ borderCollapse: "collapse" }}>
                        <thead>
                          <tr>
                            {Object.keys(s.sampleRows[0]).map((col) => (
                              <th key={col} style={{ borderBottom: `1px solid ${LINE}`, padding: "6px 8px", textAlign: "left", fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {s.sampleRows.map((row, idx) => (
                            <tr key={idx}>
                              {Object.values(row).map((val, cIdx) => (
                                <td key={cIdx} style={{ borderBottom: `1px solid ${LINE}`, padding: "6px 8px", fontFamily: F_SANS, fontSize: 12.5, color: INK }}>
                                  {String(val ?? "")}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Panel>
      }

      {section === "mapping" && <Panel style={{ padding: 24 }} className="mb-6">
        <Eyebrow color={GOLD}>Header mapping</Eyebrow>
        <div style={{ fontFamily: F_SERIF, fontSize: 18, color: INK }} className="mt-1 mb-3">
          Map custom sheet headers
        </div>
        <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mb-3">
          Unknown headers found in uploads are captured automatically. Map them here once, and future uploads use the mapping.
        </div>

        {uploadUnmapped.length > 0 && (
          <div className="mb-4 rounded-xl p-3.5" style={{ border: `1px solid ${LINE}`, background: "#F8FCFB" }}>
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: TEAL }} className="uppercase tracking-wide mb-1">
              Pending from selected files
            </div>
            <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }} className="mb-2">
              These are from the files currently selected in Ingestion. Click a header to prefill mapping.
            </div>
            <div className="flex flex-wrap gap-2">
              {uploadUnmapped.map((h) => (
                <button
                  key={`pending-${h.kind}-${h.sheetName}-${h.header}`}
                  onClick={() => {
                    setAlias(h.header);
                    setKind(h.kind);
                    setCanonicalKey(h.kind === "licenses" ? "employeeId" : "id");
                    setCustomCanonicalKey("");
                    setUseCustomKey(false);
                  }}
                  style={{ fontFamily: F_SANS, fontSize: 12, border: `1px solid ${LINE}`, color: "#3E4D61", background: "#fff" }}
                  className="px-2.5 py-1.5 rounded"
                  title={`${h.sheetName} (${h.kind})`}
                >
                  {h.header} <span style={{ color: MUTE }}>({h.kind})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch">
          <select
            value={kind}
            onChange={(e) => {
              const nextKind = e.target.value as "month" | "licenses";
              setKind(nextKind);
              setCanonicalKey(nextKind === "licenses" ? "employeeId" : "id");
              setCustomCanonicalKey("");
              setUseCustomKey(false);
            }}
            style={{ fontFamily: F_SANS, fontSize: 13.5, border: `1px solid ${LINE}`, background: "#fff" }}
            className="px-3 py-2.5 rounded"
          >
            <option value="month">Month payroll fields</option>
            <option value="licenses">License fields</option>
          </select>

          <input
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="Header text, e.g. Emp Number"
            style={{ fontFamily: F_SANS, fontSize: 13.5, border: `1px solid ${LINE}` }}
            className="px-3 py-2.5 rounded"
          />

          <select
            value={canonicalKey}
            onChange={(e) => {
              const next = e.target.value;
              setCanonicalKey(next);
              if (next === "__custom__") setUseCustomKey(true);
            }}
            style={{ fontFamily: F_SANS, fontSize: 13.5, border: `1px solid ${LINE}`, background: "#fff" }}
            className="px-3 py-2.5 rounded"
          >
            {fieldOptions.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
            {kind === "month" && <option value="__custom__">Custom new payroll field...</option>}
          </select>

          {kind === "month" && (
            <button
              onClick={() => {
                setUseCustomKey((p) => !p);
                if (!useCustomKey) setCanonicalKey("__custom__");
              }}
              className="px-3 py-2.5 rounded"
              style={{ fontFamily: F_MONO, fontSize: 11, border: `1px dashed ${TEAL}`, color: TEAL, background: useCustomKey ? "rgba(13,122,119,0.1)" : "#fff" }}
            >
              {useCustomKey ? "Using Custom Field Key" : "Use Custom Field Key"}
            </button>
          )}

          {(canonicalKey === "__custom__" || useCustomKey) && (
            <input
              value={customCanonicalKey}
              onChange={(e) => setCustomCanonicalKey(e.target.value)}
              placeholder="New field key, e.g. shiftAllowance"
              style={{ fontFamily: F_SANS, fontSize: 13.5, border: `1px solid ${LINE}` }}
              className="px-3 py-2.5 rounded"
            />
          )}

          <button
            onClick={saveAlias}
            disabled={!canOperate || !alias.trim() || busy || ((canonicalKey === "__custom__" || useCustomKey) && !customCanonicalKey.trim())}
            style={{
              fontFamily: F_MONO,
              fontSize: 12,
              background: TEAL,
              color: "#FBF9F4",
              opacity: !canOperate || !alias.trim() || busy || ((canonicalKey === "__custom__" || useCustomKey) && !customCanonicalKey.trim()) ? 0.4 : 1,
            }}
            className="px-4 py-2.5 rounded uppercase tracking-wide"
          >
            Save mapping
          </button>
        </div>

        {unmappedHeaders.length > 0 && (
          <div className="mt-4">
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">
              Unmapped headers detected
            </div>
            <div className="flex flex-wrap gap-2">
              {unmappedHeaders.slice(0, 16).map((h) => (
                <button
                  key={`${h.kind}-${h.sheetName || "sheet"}-${h.header}`}
                  onClick={() => setAlias(h.header)}
                  style={{ fontFamily: F_SANS, fontSize: 12, border: `1px solid ${LINE}`, color: "#48504A" }}
                  className="px-2.5 py-1.5 rounded"
                  title={`${h.kind}${h.sheetName ? `: ${h.sheetName}` : ""} (${h.seenCount} seen)`}
                >
                  {h.header}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 rounded-xl p-3" style={{ border: `1px dashed ${LINE}`, background: PAPER }}>
          <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-1">
            How new fields are stored
          </div>
          <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: MUTE }}>
            You do not need a separate DB column for each new payroll header. Custom mapped keys are stored in
            <span style={{ fontFamily: F_MONO, color: INK }}> payroll_rows.extra_fields (JSONB)</span>.
            Add dedicated columns only if you want special indexing/reporting on that field.
          </div>
        </div>

        {headerAliases.length > 0 && (
          <div className="mt-4">
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">
              Recent mappings
            </div>
            <div className="grid gap-2">
              {headerAliases.slice(0, 10).map((m, idx) => (
                <div key={`${m.alias}-${m.canonicalKey}-${idx}`} style={{ border: `1px solid ${LINE}` }} className="px-3 py-2 rounded">
                  <span style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{m.alias}</span>
                  <span style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="ml-2">→ {m.canonicalKey}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {observedHeaders.length > 0 && (
          <div className="mt-4">
            <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }} className="uppercase tracking-wide mb-2">
              Captured headers from uploaded sheets
            </div>
            <div style={{ border: `1px solid ${LINE}` }} className="rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[780px]">
                  <div
                    className="grid px-3 py-2"
                    style={{ gridTemplateColumns: "1.2fr 1fr 0.9fr 0.9fr 0.5fr", borderBottom: `1px solid ${LINE}`, fontFamily: F_MONO, fontSize: 10.5, letterSpacing: "0.08em", color: MUTE }}
                  >
                    <div className="uppercase">Header</div>
                    <div className="uppercase">Sheet</div>
                    <div className="uppercase">Type</div>
                    <div className="uppercase">Mapped to</div>
                    <div className="uppercase text-right">Seen</div>
                  </div>
                  {observedHeaders.slice(0, 30).map((h) => (
                    <button
                      key={`${h.kind}-${h.sheetName || "sheet"}-${h.header}-${h.mappedKey || "none"}`}
                      onClick={() => setAlias(h.header)}
                      className="grid w-full text-left px-3 py-2.5 hover:bg-black/5"
                      style={{ gridTemplateColumns: "1.2fr 1fr 0.9fr 0.9fr 0.5fr", borderBottom: `1px solid ${LINE}` }}
                      title={h.sourceFile || ""}
                    >
                      <div style={{ fontFamily: F_SANS, fontSize: 12.5, color: INK }}>{h.header}</div>
                      <div style={{ fontFamily: F_SANS, fontSize: 12, color: MUTE }}>{h.sheetName || "-"}</div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE }}>{h.kind}</div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: h.mappedKey ? SAGE : RUST }}>
                        {h.mappedKey || "unmapped"}
                      </div>
                      <div style={{ fontFamily: F_MONO, fontSize: 11, color: MUTE, textAlign: "right" }}>{h.seenCount}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Panel>
      }

      {section === "months" && <Panel>
        <div style={{ borderBottom: `1px solid ${LINE}` }} className="px-4 py-3">
          <Eyebrow>
            Library &middot; {order.length} month{order.length === 1 ? "" : "s"} stored
          </Eyebrow>
        </div>
        {order.length === 0 ? (
          <div style={{ fontFamily: F_SANS, fontSize: 13, color: MUTE }} className="px-4 py-8 text-center">
            No months uploaded yet.
          </div>
        ) : (
          order.map((l) => (
            <div key={l} style={{ borderBottom: `1px solid ${LINE}` }} className="flex items-center justify-between px-4 py-3">
              <span style={{ fontFamily: F_SANS, fontSize: 14, color: INK }}>{l}</span>
              {canOperate ? (
                <button onClick={() => confirmDeleteMonth(l)} style={{ color: RUST }} className="p-1.5 rounded hover:bg-black/5">
                  <Trash2 size={15} />
                </button>
              ) : (
                <span style={{ fontFamily: F_MONO, fontSize: 10.5, color: MUTE }}>read-only</span>
              )}
            </div>
          ))
        )}
      </Panel>
      }
      </div>
    </div>
  );
}
