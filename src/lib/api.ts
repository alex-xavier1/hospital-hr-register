/**
 * Client for the local backend (server/). Replaces the old localStorage-only
 * persistence: data now lives in Postgres, is shared across tabs/machines,
 * and updates live via SSE whenever the watched Excel workbook changes or
 * someone uploads a new one from the dashboard.
 */
import type { LicenseRecord, MonthData, PayrollRow } from "@/types/payroll";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";
const TOKEN_KEY = "hospital-hr-register:auth-token";
const TOKEN_EXP_KEY = "hospital-hr-register:auth-token-exp";

let authToken: string | null = null;

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = String(token || "").split(".");
  if (parts.length < 2) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)
        .join("")
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function inferTokenExpMs(token: string): number {
  const payload = decodeJwtPayload(token);
  const exp = Number(payload?.exp);
  if (Number.isFinite(exp) && exp > 0) {
    return exp * 1000;
  }
  // Fallback: 1 hour from now.
  return Date.now() + 60 * 60 * 1000;
}

function clearStoredToken() {
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_EXP_KEY);
}

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) {
    window.sessionStorage.setItem(TOKEN_KEY, token);
    window.sessionStorage.setItem(TOKEN_EXP_KEY, String(inferTokenExpMs(token)));
  } else {
    clearStoredToken();
  }
}

export function loadAuthToken(): string | null {
  if (authToken) return authToken;
  const expMs = Number(window.sessionStorage.getItem(TOKEN_EXP_KEY) || 0);
  if (Number.isFinite(expMs) && expMs > 0 && Date.now() >= expMs) {
    clearStoredToken();
    authToken = null;
    return null;
  }
  authToken = window.sessionStorage.getItem(TOKEN_KEY);
  return authToken;
}

export function getAuthTokenExpiryMs(): number | null {
  const expMs = Number(window.sessionStorage.getItem(TOKEN_EXP_KEY) || 0);
  if (!Number.isFinite(expMs) || expMs <= 0) return null;
  return expMs;
}

export interface SyncSummary {
  filePath: string;
  status: "ok" | "error";
  message: string | null;
  sheets: { sheetName: string; kind: "month" | "licenses"; rows: number }[];
}

export interface ReprocessUploadsResult {
  ok: boolean;
  uploadDir: string;
  processed: number;
  succeeded: number;
  failed: number;
  results: Array<
    | { filePath: string; ok: true; summary: SyncSummary }
    | { filePath: string; ok: false; error: string }
  >;
}

export interface BatchUploadResult {
  ok: boolean;
  uploaded: number;
  succeeded: number;
  failed: number;
  results: Array<
    | { file: string; ok: true; summary: SyncSummary }
    | { file: string; ok: false; error: string }
  >;
}

export interface UploadedFileRecord {
  name: string;
  size: number;
  updatedAt: string;
}

export interface PagedUploadedFiles {
  total: number;
  page: number;
  limit: number;
  items: UploadedFileRecord[];
}

export interface UploadedFilePreview {
  file: UploadedFileRecord & { path: string };
  sheets: Array<{
    sheetName: string;
    kind: "month" | "licenses";
    headerIndex: number;
    headerScore: number;
    headers: Array<{ raw: string; normalized: string; mappedKey: string | null }>;
    sampleRows: Array<Record<string, unknown>>;
  }>;
}

export interface HeaderAliasRecord {
  alias: string;
  alias_norm: string;
  canonicalKey: string;
  updated_at: string;
}

export interface UnmappedHeaderRecord {
  header: string;
  header_norm: string;
  sheetName: string | null;
  kind: "month" | "licenses";
  sourceFile: string | null;
  seenCount: number;
  lastSeenAt: string;
}

export interface ObservedHeaderRecord {
  header: string;
  header_norm: string;
  sheetName: string | null;
  kind: "month" | "licenses";
  sourceFile: string | null;
  mappedKey: string | null;
  seenCount: number;
  lastSeenAt: string;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = loadAuthToken();
  const headers = new Headers(init?.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: "hr_admin" | "payroll_operator" | "auditor";
  title?: string;
  phone?: string;
  avatarUrl?: string;
  preferences?: Record<string, unknown>;
}

function toAbsoluteApiUrl(urlPath: string | null | undefined): string {
  const value = String(urlPath || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/")) return `${API_BASE}${value}`;
  return `${API_BASE}/${value}`;
}

function normalizeUser(user: AuthUser): AuthUser {
  return {
    ...user,
    title: user.title || "",
    phone: user.phone || "",
    avatarUrl: toAbsoluteApiUrl(user.avatarUrl),
    preferences: user.preferences || {},
  };
}

export interface AdminUserRecord {
  id: number;
  email: string;
  name: string;
  role: "hr_admin" | "payroll_operator" | "auditor";
  active: boolean;
  title?: string;
  phone?: string;
  avatar_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface EmployeeMasterRecord {
  employee_id: string;
  name: string | null;
  dept: string | null;
  role: string | null;
  active: boolean;
  first_seen_month: string | null;
  last_seen_month: string | null;
  first_seen_at: string;
  last_seen_at: string;
  updated_at: string;
}

export interface EmployeeHistoryRecord {
  employee_id: string;
  month_label: string;
  name: string | null;
  dept: string | null;
  role: string | null;
  gross: number;
  deductions: number;
  net: number;
  present_days: number | null;
  lop_days: number | null;
  payment_status: string | null;
  bank_account_masked: string | null;
  source_file: string | null;
  captured_at: string;
  updated_at: string;
}

export async function loginApi(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const res = await apiFetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const payload = await json<{ token: string; user: AuthUser }>(res);
  setAuthToken(payload.token);
  return { ...payload, user: normalizeUser(payload.user) };
}

export async function signupApi(name: string, email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const res = await apiFetch("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  const payload = await json<{ token: string; user: AuthUser }>(res);
  setAuthToken(payload.token);
  return { ...payload, user: normalizeUser(payload.user) };
}

export async function meApi(): Promise<{ user: AuthUser }> {
  const res = await apiFetch("/api/auth/me");
  const payload = await json<{ user: AuthUser }>(res);
  return { user: normalizeUser(payload.user) };
}

export async function updateMeApi(input: {
  name?: string;
  title?: string;
  phone?: string;
  preferences?: Record<string, unknown>;
}): Promise<{ user: AuthUser }> {
  const res = await apiFetch("/api/auth/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await json<{ ok: boolean; user: AuthUser }>(res);
  return { user: normalizeUser(payload.user) };
}

export async function changeMyPasswordApi(currentPassword: string, newPassword: string): Promise<void> {
  await apiFetch("/api/auth/me/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword }),
  }).then(json);
}

export async function uploadMyAvatarApi(file: File): Promise<{ user: AuthUser }> {
  const form = new FormData();
  form.append("avatar", file);
  const res = await apiFetch("/api/auth/me/avatar", {
    method: "POST",
    body: form,
  });
  const payload = await json<{ ok: boolean; user: AuthUser }>(res);
  return { user: normalizeUser(payload.user) };
}

export async function fetchUsersApi(): Promise<AdminUserRecord[]> {
  const res = await apiFetch("/api/auth/users");
  return json(res);
}

export async function createUserApi(input: {
  email: string;
  name: string;
  password: string;
  role: "hr_admin" | "payroll_operator" | "auditor";
}): Promise<AdminUserRecord> {
  const res = await apiFetch("/api/auth/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return json(res);
}

export async function resetUserPasswordApi(email: string, newPassword: string): Promise<void> {
  await apiFetch("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, newPassword }),
  }).then(json);
}

export async function setUserActiveApi(id: number, active: boolean): Promise<AdminUserRecord> {
  const res = await apiFetch(`/api/auth/users/${id}/active`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ active }),
  });
  const payload = await json<{ ok: boolean; user: AdminUserRecord }>(res);
  return payload.user;
}

export async function fetchEmployeesApi(input?: {
  q?: string;
  page?: number;
  limit?: number;
  active?: boolean;
}): Promise<{ total: number; page: number; limit: number; items: EmployeeMasterRecord[] }> {
  const q = new URLSearchParams();
  if (input?.q) q.set("q", input.q);
  if (input?.page) q.set("page", String(input.page));
  if (input?.limit) q.set("limit", String(input.limit));
  if (typeof input?.active === "boolean") q.set("active", String(input.active));
  const path = q.toString() ? `/api/employees?${q.toString()}` : "/api/employees";
  const res = await apiFetch(path);
  return json(res);
}

export async function updateEmployeeApi(
  employeeId: string,
  input: { name?: string; dept?: string; role?: string; active?: boolean }
): Promise<EmployeeMasterRecord> {
  const res = await apiFetch(`/api/employees/${encodeURIComponent(employeeId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await json<{ ok: boolean; employee: EmployeeMasterRecord }>(res);
  return payload.employee;
}

export async function fetchEmployeeHistoryApi(employeeId: string, limit = 60): Promise<EmployeeHistoryRecord[]> {
  const res = await apiFetch(`/api/employees/${encodeURIComponent(employeeId)}/history?limit=${encodeURIComponent(String(limit))}`);
  const payload = await json<{ employeeId: string; items: EmployeeHistoryRecord[] }>(res);
  return payload.items;
}

export async function getEmployeePolicyApi(): Promise<{ monthsWindow: number }> {
  const res = await apiFetch(`/api/employees/policy`);
  return json(res);
}

export async function updateEmployeePolicyApi(monthsWindow: number): Promise<{
  ok: boolean;
  monthsWindow: number;
  summary: { monthsWindow: number; recentMonths: string[]; changed: number; activeCount: number; inactiveCount: number };
}> {
  const res = await apiFetch(`/api/employees/policy`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ monthsWindow }),
  });
  return json(res);
}

export async function recomputeEmployeeActiveApi(): Promise<{
  ok: boolean;
  summary: { monthsWindow: number; recentMonths: string[]; changed: number; activeCount: number; inactiveCount: number };
}> {
  const res = await apiFetch(`/api/employees/recompute-active`, { method: "POST" });
  return json(res);
}

export async function fetchAllMonths(): Promise<{ order: string[]; months: MonthData }> {
  const res = await apiFetch(`/api/months`);
  return json(res);
}

export async function deleteMonthApi(label: string): Promise<void> {
  await apiFetch(`/api/months/${encodeURIComponent(label)}`, { method: "DELETE" }).then(json);
}

export async function fetchLicenses(): Promise<LicenseRecord[]> {
  const res = await apiFetch(`/api/licenses`);
  return json(res);
}

export async function saveLicensesApi(list: LicenseRecord[]): Promise<void> {
  await apiFetch(`/api/licenses`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(list),
  }).then(json);
}

export async function reprocessUploadedWorkbooks(): Promise<ReprocessUploadsResult> {
  const res = await apiFetch(`/api/sync/reprocess-uploads`, { method: "POST" });
  return json(res);
}

export async function fetchHeaderAliases(): Promise<HeaderAliasRecord[]> {
  const res = await apiFetch(`/api/sync/header-aliases`);
  return json(res);
}

export async function fetchUnmappedHeaders(limit = 50): Promise<UnmappedHeaderRecord[]> {
  const res = await apiFetch(`/api/sync/unmapped-headers?limit=${encodeURIComponent(String(limit))}`);
  return json(res);
}

export async function fetchObservedHeaders(limit = 200): Promise<ObservedHeaderRecord[]> {
  const res = await apiFetch(`/api/sync/observed-headers?limit=${encodeURIComponent(String(limit))}`);
  return json(res);
}

export async function saveHeaderAlias(alias: string, canonicalKey: string, kind: "month" | "licenses" = "month"): Promise<void> {
  await apiFetch(`/api/sync/header-aliases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ alias, canonicalKey, kind }),
  }).then(json);
}

/** Uploads a workbook (any number of sheets) to the backend, which parses
 *  every sheet and syncs it into Postgres — the same path the folder
 *  watcher uses for files edited outside the browser. */
export async function uploadWorkbook(file: File): Promise<SyncSummary> {
  const form = new FormData();
  form.append("file", file);
  const res = await apiFetch(`/api/upload`, { method: "POST", body: form });
  return json(res);
}

export async function uploadWorkbooks(files: File[]): Promise<BatchUploadResult> {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  const res = await apiFetch(`/api/upload/batch`, { method: "POST", body: form });
  return json(res);
}

export async function fetchUploadedFiles(): Promise<PagedUploadedFiles> {
  const res = await apiFetch(`/api/upload/files`);
  return json(res);
}

export async function deleteUploadedFile(name: string): Promise<void> {
  await apiFetch(`/api/upload/files/${encodeURIComponent(name)}`, { method: "DELETE" }).then(json);
}

export async function fetchUploadedFilePreview(name: string): Promise<UploadedFilePreview> {
  const res = await apiFetch(`/api/upload/files/preview?name=${encodeURIComponent(name)}`);
  return json(res);
}

/** Subscribes to live sync events (file-watch or upload). Call the returned
 *  cleanup function to close the connection (e.g. on unmount). */
export function subscribeToSync(onSync: (summary: SyncSummary) => void, onError?: (msg: string) => void) {
  const token = loadAuthToken();
  const source = new EventSource(`${API_BASE}/api/events${token ? `?token=${encodeURIComponent(token)}` : ""}`);
  source.addEventListener("sync", (e) => {
    try {
      onSync(JSON.parse((e as MessageEvent).data));
    } catch {
      /* ignore malformed event */
    }
  });
  source.addEventListener("sync-error", (e) => {
    try {
      const data = JSON.parse((e as MessageEvent).data);
      onError?.(data.message);
    } catch {
      /* ignore */
    }
  });
  return () => source.close();
}

export type { PayrollRow };
