import { createEffect, createSignal } from "solid-js";

export interface StageStep<T extends string> {
  readonly delayMs: number;
  readonly phase: T;
}

/** Returns a per-item stagger delay that fits `count` beats cleanly within `budgetMs`. */
export function staggerStepMs(count: number, budgetMs: number, minMs: number, maxMs: number): number {
  if (count <= 1) return minMs;
  return Math.max(minMs, Math.min(maxMs, Math.round(budgetMs / count)));
}

/** True when the user prefers reduced motion via the OS/browser media query. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Advances from `initial` through timed phases per `key()`, jumping to the final phase when `immediate()` holds. */
export function useStagePhases<T extends string>(
  key: () => string,
  initial: T,
  steps: () => readonly StageStep<T>[],
  immediate: () => boolean = prefersReducedMotion,
): () => T {
  const finalOf = (plan: readonly StageStep<T>[]): string => (plan.length > 0 ? plan[plan.length - 1].phase : initial);
  const [phase, setPhase] = createSignal<string>(initial);
  const set = (next: string): void => {
    setPhase(next);
  };
  createEffect(
    () => ({ k: key(), skip: immediate(), plan: steps() }),
    ({ skip, plan }) => {
      if (skip || plan.length === 0) {
        set(finalOf(plan));
        return;
      }
      set(initial);
      const timers = plan.map((step) => window.setTimeout(() => set(step.phase), step.delayMs));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    },
  );
  return () => phase() as T;
}
