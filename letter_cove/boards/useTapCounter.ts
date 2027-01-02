import { createEffect, createSignal } from "solid-js";

/** Tracks unique tap order within a round and resets automatically when `roundId()` changes. */
export function useTapCounter(roundId: () => string, isSolved: () => boolean) {
  const [tapped, setTapped] = createSignal<number[]>([]);
  createEffect(roundId, () => {
    setTapped([]);
  });
  const orderOf = (index: number): number => tapped().indexOf(index) + 1;
  const tap = (index: number, onCount?: (count: number) => void): void => {
    if (isSolved()) return;
    let order = 0;
    setTapped((prev) => {
      const next = prev.includes(index) ? prev : [...prev, index];
      order = next.indexOf(index) + 1;
      return next;
    });
    onCount?.(order);
  };
  return { orderOf, tap };
}
