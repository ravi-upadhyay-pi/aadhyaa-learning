/** Keeps small values between visits. The game still works in browsers that block storage. */

export function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSaved(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Without storage, the value lasts until the page closes.
  }
}

export function forgetSaved(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was saved.
  }
}

/** Settings that are on or off. */
export const readSwitch = (key: string, usually: boolean): boolean => (readSaved(key) ?? (usually ? '1' : '0')) !== '0';
export const writeSwitch = (key: string, isOn: boolean): void => writeSaved(key, isOn ? '1' : '0');
