import { useCallback, useEffect, useRef, useState } from "react";
import type { LicenseRecord, MonthData } from "@/types/payroll";
import {
  deleteMonthApi,
  deleteUploadedFile,
  fetchAllMonths,
  fetchHeaderAliases,
  fetchLicenses,
  fetchObservedHeaders,
  fetchUploadedFiles,
  fetchUnmappedHeaders,
  reprocessUploadedWorkbooks,
  saveHeaderAlias,
  saveLicensesApi,
  subscribeToSync,
  uploadWorkbook,
  uploadWorkbooks,
} from "@/lib/api";
import { buildSampleLicenses, buildSampleSeries } from "@/data/sampleData";
import * as XLSX from "xlsx";

/** Live dashboard state, sourced from the local backend (Postgres) instead
 *  of localStorage. Any sheet in the watched workbook — edited on disk,
 *  synced from a Drive folder, or uploaded here — shows up automatically. */
export function useHrRegister() {
  const [ready, setReady] = useState(false);
  const [months, setMonths] = useState<MonthData>({});
  const [order, setOrder] = useState<string[]>([]);
  const [licenses, setLicenses] = useState<LicenseRecord[]>([]);
  const [headerAliases, setHeaderAliases] = useState<Array<{ alias: string; canonicalKey: string }>>([]);
  const [unmappedHeaders, setUnmappedHeaders] = useState<Array<{ header: string; sheetName: string | null; kind: "month" | "licenses"; seenCount: number }>>([]);
  const [observedHeaders, setObservedHeaders] = useState<Array<{ header: string; sheetName: string | null; kind: "month" | "licenses"; mappedKey: string | null; seenCount: number; sourceFile: string | null }>>([]);
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; size: number; updatedAt: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const refreshing = useRef(false);

  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const [{ order: newOrder, months: newMonths }, newLicenses] = await Promise.all([
        fetchAllMonths(),
        fetchLicenses(),
      ]);
      const [aliases, unmapped] = await Promise.all([
        fetchHeaderAliases().catch(() => []),
        fetchUnmappedHeaders().catch(() => []),
      ]);
      const observed = await fetchObservedHeaders().catch(() => []);
      const uploadList = await fetchUploadedFiles().catch(() => ({ items: [] }));
      setOrder(newOrder);
      setMonths(newMonths);
      setLicenses(newLicenses);
      setHeaderAliases(aliases.map((a) => ({ alias: a.alias, canonicalKey: a.canonicalKey })));
      setUnmappedHeaders(unmapped.map((u) => ({
        header: u.header,
        sheetName: u.sheetName,
        kind: u.kind,
        seenCount: u.seenCount,
      })));
      setObservedHeaders(
        observed.map((h) => ({
          header: h.header,
          sheetName: h.sheetName,
          kind: h.kind,
          mappedKey: h.mappedKey,
          seenCount: h.seenCount,
          sourceFile: h.sourceFile,
        }))
      );
      setUploadedFiles(uploadList.items || []);
      setError(null);
    } catch {
      setError("Could not reach the local backend. Is the server running (npm start in /server)?");
    } finally {
      refreshing.current = false;
    }
  }, []);

  // Initial load.
  useEffect(() => {
    (async () => {
      await refresh();
      setReady(true);
    })();
  }, [refresh]);

  // Live updates: whenever the watcher or an upload syncs a workbook,
  // re-fetch so every open dashboard tab reflects it immediately.
  useEffect(() => {
    const unsubscribe = subscribeToSync(
      (summary) => {
        const names = summary.sheets.map((s) => s.sheetName).join(", ");
        setLiveNotice(`Synced ${names || "workbook"} just now`);
        refresh();
        window.setTimeout(() => setLiveNotice(null), 4000);
      },
      (message) => setError(`Sync failed: ${message}`)
    );
    return unsubscribe;
  }, [refresh]);

  const addMonths = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      // A single workbook can carry multiple month sheets, and users can
      // upload multiple workbooks in one action.
      if (files.length === 1) {
        await uploadWorkbook(files[0]);
      } else {
        const result = await uploadWorkbooks(files);
        if (result.failed > 0) {
          setError(`Synced ${result.succeeded}/${result.uploaded} files. ${result.failed} failed.`);
        }
      }
      await refresh();
    } catch {
      setError("Could not sync selected files. Make sure they are valid workbooks and the backend is running.");
    }
    setBusy(false);
  };

  const removeUploadedFile = async (name: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteUploadedFile(name);
      await refresh();
      setLiveNotice(`Removed uploaded file: ${name}`);
      window.setTimeout(() => setLiveNotice(null), 4000);
    } catch {
      setError("Could not remove uploaded file — please try again.");
    }
    setBusy(false);
  };

  const deleteMonth = async (label: string) => {
    try {
      await deleteMonthApi(label);
      await refresh();
    } catch {
      setError("Could not delete that month — please try again.");
    }
  };

  const loadSampleData = async () => {
    setBusy(true);
    setError(null);
    try {
      // Build one workbook with one sheet per sample month, plus a
      // "Licenses" sheet, and push it through the real upload/sync path —
      // this exercises the exact flow real data will take.
      const wb = XLSX.utils.book_new();
      for (const { label, rows } of buildSampleSeries()) {
        const ws = XLSX.utils.json_to_sheet(rows);
        XLSX.utils.book_append_sheet(wb, ws, label.slice(0, 31));
      }
      const sampleLicenses = buildSampleLicenses();
      const licenseRows = sampleLicenses.map((l) => ({
        "Employee ID": l.employeeId,
        "Employee Name": l.employeeName,
        Type: l.type,
        "Issue Date": l.issueDate,
        "Expiry Date": l.expiryDate,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(licenseRows), "Licenses");

      const wbArray = XLSX.write(wb, { type: "array", bookType: "xlsx" });
      const file = new File([wbArray], "sample-hr-register.xlsx", {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      await uploadWorkbook(file);
      await refresh();
    } catch {
      setError("Could not load sample data — please try again.");
    }
    setBusy(false);
  };

  const reprocessUploads = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await reprocessUploadedWorkbooks();
      await refresh();
      if (result.processed === 0) {
        setLiveNotice("No uploaded workbooks found to reprocess");
      } else if (result.failed > 0) {
        setError(`Reprocessed ${result.succeeded}/${result.processed} files. ${result.failed} failed.`);
        setLiveNotice(`Reprocessed ${result.succeeded}/${result.processed} uploads`);
      } else {
        setLiveNotice(`Reprocessed ${result.processed} uploaded workbook${result.processed === 1 ? "" : "s"}`);
      }
      window.setTimeout(() => setLiveNotice(null), 5000);
    } catch {
      setError("Could not reprocess uploaded workbooks — please check that the backend is running.");
    }
    setBusy(false);
  };

  const addHeaderAlias = async (alias: string, canonicalKey: string, kind: "month" | "licenses") => {
    const cleanAlias = alias.trim();
    if (!cleanAlias) return;
    setBusy(true);
    setError(null);
    try {
      await saveHeaderAlias(cleanAlias, canonicalKey, kind);
      const result = await reprocessUploadedWorkbooks();
      await refresh();
      if (result.failed > 0) {
        setError(`Header mapping saved, but ${result.failed} file(s) failed to reprocess.`);
      }
      setLiveNotice(`Mapped "${cleanAlias}" -> ${canonicalKey} (${kind}) and reprocessed uploads`);
      window.setTimeout(() => setLiveNotice(null), 5000);
    } catch {
      setError("Could not save header mapping — please try again.");
    }
    setBusy(false);
  };

  const saveLicenses = async (list: LicenseRecord[]) => {
    setLicenses(list);
    try {
      await saveLicensesApi(list);
    } catch {
      setError("Could not save license changes — please try again.");
    }
  };

  return {
    ready,
    months,
    order,
    licenses,
    headerAliases,
    unmappedHeaders,
    observedHeaders,
    uploadedFiles,
    busy,
    error,
    liveNotice,
    addMonths,
    deleteMonth,
    removeUploadedFile,
    loadSampleData,
    reprocessUploads,
    addHeaderAlias,
    saveLicenses,
    hasData: order.length > 0,
  };
}
