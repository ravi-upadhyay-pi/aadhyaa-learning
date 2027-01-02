import { createEffect, createSignal } from "solid-js";

interface TimedEntry<T> {
  value: T;
  seq: number;
}

/** Holds a triggered value for `durationMs`, automatically clearing on expiry or unmount. */
export function useTimedValue<T>(
  durationMs: number,
  onExpire?: () => void,
): [() => T | null, (value: T) => void] {
  const [entry, setEntry] = createSignal<TimedEntry<T> | null>(null);
  let seq = 0;
  createEffect(
    () => entry(),
    (active) => {
      if (!active) return;
      const id = globalThis.setTimeout(() => {
        // Ignore stale timers from superseded triggers so newer animations stay intact.
        if (entry()?.seq !== active.seq) return;
        setEntry(null);
        onExpire?.();
      }, durationMs);
      return () => globalThis.clearTimeout(id);
    },
  );
  const trigger = (value: T): void => {
    seq += 1;
    setEntry({ value, seq });
  };
  return [() => entry()?.value ?? null, trigger];
}

/** Holds a transient boolean flag active for `durationMs` on each trigger. */
export function useTimedFlag(
  durationMs: number,
  onExpire?: () => void,
): [() => boolean, () => void] {
  const [value, triggerValue] = useTimedValue<true>(durationMs, onExpire);
  return [() => value() !== null, () => triggerValue(true)];
}
