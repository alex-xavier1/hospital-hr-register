/**
 * Thin async wrapper around localStorage.
 *
 * Kept async and namespaced so it's a one-line swap for a real backend
 * (REST API, IndexedDB, Supabase, etc.) later — every call site in this
 * project already awaits these functions.
 */

const NAMESPACE = "hospital-hr-register:";

export async function storageGet(key: string): Promise<string | null> {
  try {
    return window.localStorage.getItem(NAMESPACE + key);
  } catch {
    return null;
  }
}

export async function storageSet(key: string, value: string): Promise<void> {
  window.localStorage.setItem(NAMESPACE + key, value);
}

export async function storageDelete(key: string): Promise<void> {
  window.localStorage.removeItem(NAMESPACE + key);
}
