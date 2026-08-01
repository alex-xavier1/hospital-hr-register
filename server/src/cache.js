const CACHE = new Map();

export function getCache(key) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    CACHE.delete(key);
    return null;
  }
  return hit.value;
}

export function setCache(key, value, ttlMs = 15000) {
  CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function clearCache(prefix = "") {
  if (!prefix) {
    CACHE.clear();
    return;
  }
  for (const key of CACHE.keys()) {
    if (key.startsWith(prefix)) CACHE.delete(key);
  }
}
