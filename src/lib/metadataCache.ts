interface CacheEntry<T> {
  value: T;
  expiresAtMs: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

export function getCachedMetadata<T>(key: string, nowMs = Date.now()): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (nowMs > entry.expiresAtMs) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedMetadata<T>(
  key: string,
  value: T,
  ttlMs = 5 * 60 * 1000,
  nowMs = Date.now()
): void {
  memoryCache.set(key, {
    value,
    expiresAtMs: nowMs + ttlMs,
  });
}

export function clearMetadataCache(key?: string): void {
  if (key) {
    memoryCache.delete(key);
  } else {
    memoryCache.clear();
  }
}
