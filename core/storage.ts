/** Typed localStorage helpers that degrade safely when storage is blocked or full. */

export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

export function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was saved or storage is unavailable.
  }
}

export function readStorageBool(key: string, fallback: boolean): boolean {
  const raw = readStorage(key);
  if (raw === null) return fallback;
  return raw !== "0" && raw !== "false";
}

export function writeStorageBool(key: string, value: boolean): void {
  writeStorage(key, value ? "1" : "0");
}

export function readStorageJson<T>(key: string): T | null;
export function readStorageJson<T>(key: string, fallback: T): T;
export function readStorageJson<T>(key: string, fallback?: T): T | null {
  const raw = readStorage(key);
  if (!raw) return fallback ?? null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback ?? null;
  }
}

export function writeStorageJson(key: string, value: unknown): void {
  writeStorage(key, JSON.stringify(value));
}
