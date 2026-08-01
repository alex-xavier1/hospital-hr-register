import * as XLSX from "xlsx";
import type { PayrollRow } from "@/types/payroll";
import { mapRow } from "./headerMap";

export interface ExportSheet {
  name: string;
  rows: Record<string, unknown>[];
}

/** Reads the first sheet of an uploaded .xlsx/.xls/.csv file and maps every
 *  row into a PayrollRow using the header auto-detection rules. */
export function parseWorkbook(file: File): Promise<PayrollRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target?.result, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true });
        const headers = rows[0] ?? [];
        const data = rows
          .slice(1)
          .filter((r) => r.length && r.some((c) => c !== undefined && c !== ""));
        resolve(data.map((r) => mapRow(r, headers)));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

/** Exports a reconciliation result (or any tabular record set) to a
 *  downloadable .xlsx file using the browser's file-save prompt. */
export function exportRowsToXlsx(
  rows: Record<string, unknown>[],
  sheetName: string,
  fileName: string
): void {
  exportSheetsToXlsx([{ name: sheetName, rows }], fileName);
}

export function exportSheetsToXlsx(sheets: ExportSheet[], fileName: string): void {
  const wb = XLSX.utils.book_new();
  sheets.forEach((sheet, index) => {
    const safeName = (sheet.name || `Sheet${index + 1}`).slice(0, 31);
    const ws = XLSX.utils.json_to_sheet(sheet.rows);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  });
  XLSX.writeFile(wb, fileName);
}
