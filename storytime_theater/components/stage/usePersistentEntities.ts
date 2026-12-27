import { createEffect, createSignal, onCleanup, type Accessor, type Signal } from "solid-js";
import type { EntityLifecycle, PruneStep } from "../../model/stageDiff";

interface SettleStep<T> {
  id: string;
  afterMs: number;
  settled: T;
}

interface StageEntityDiff<T extends { id: string; lifecycle: EntityLifecycle }> {
  ids: string[];
  immediate: Record<string, T>;
  nextFrame: Record<string, T>;
  settle: SettleStep<T>[];
  prune: PruneStep[];
}

export interface PersistentEntities<T> {
  ids: Accessor<string[]>;
  get: (id: string) => Accessor<T>;
}

/** Reconciles stage entities by stable string ID with per-entity signals so DOM nodes never remount. */
export function usePersistentEntities<TCue, T extends { id: string; lifecycle: EntityLifecycle }>(
  cues: Accessor<TCue[]>,
  diff: (previous: Record<string, T>, nextCues: TCue[]) => StageEntityDiff<T>,
): PersistentEntities<T> {
  const signals = new Map<string, Signal<{ value: T }>>();
  const current: Record<string, T> = {};
  const settleTimers = new Map<string, number>();
  const pruneTimers = new Map<string, number>();
  const [ids, setIds] = createSignal<string[]>([]);
  let enterFrame1: number | null = null;
  let enterFrame2: number | null = null;
  const upsert = (entity: T): void => {
    if (current[entity.id] === entity && signals.has(entity.id)) return;
    current[entity.id] = entity;
    const entry = signals.get(entity.id);
    if (entry) entry[1]({ value: entity });
    else signals.set(entity.id, createSignal({ value: entity }));
  };
  const clearTimer = (timers: Map<string, number>, id: string): void => {
    const handle = timers.get(id);
    if (handle === undefined) return;
    window.clearTimeout(handle);
    timers.delete(id);
  };
  const cancelEnterFrames = (): void => {
    if (enterFrame1 !== null) {
      window.cancelAnimationFrame(enterFrame1);
      enterFrame1 = null;
    }
    if (enterFrame2 !== null) {
      window.cancelAnimationFrame(enterFrame2);
      enterFrame2 = null;
    }
  };
  const scheduleSettle = (step: SettleStep<T>): void => {
    clearTimer(settleTimers, step.id);
    const handle = window.setTimeout(() => {
      settleTimers.delete(step.id);
      const latest = current[step.id];
      if (latest && latest.lifecycle !== "exiting") upsert(step.settled);
    }, step.afterMs);
    settleTimers.set(step.id, handle);
  };
  const apply = (nextCues: TCue[]): void => {
    cancelEnterFrames();
    const result = diff(current, nextCues);
    for (const id of result.ids) {
      const entity = result.immediate[id];
      if (!entity) continue;
      if (entity.lifecycle !== "exiting") clearTimer(pruneTimers, id);
      clearTimer(settleTimers, id);
      upsert(entity);
    }
    setIds((prev) => (sameIds(prev, result.ids) ? prev : result.ids));
    const enteringIds = new Set(Object.keys(result.nextFrame));
    for (const step of result.settle) {
      if (!enteringIds.has(step.id)) scheduleSettle(step);
    }
    const entering = Object.values(result.nextFrame);
    if (entering.length > 0) {
      // Double-rAF guarantees the spawn frame paints before triggering entry transitions on Safari 15.6.
      enterFrame1 = window.requestAnimationFrame(() => {
        enterFrame1 = null;
        enterFrame2 = window.requestAnimationFrame(() => {
          enterFrame2 = null;
          for (const target of entering) {
            if (current[target.id]?.lifecycle === "entering") upsert(target);
          }
          for (const step of result.settle) {
            if (enteringIds.has(step.id)) scheduleSettle(step);
          }
        });
      });
    }
    for (const step of result.prune) {
      clearTimer(pruneTimers, step.id);
      const handle = window.setTimeout(() => {
        pruneTimers.delete(step.id);
        if (current[step.id]?.lifecycle !== "exiting") return;
        delete current[step.id];
        signals.delete(step.id);
        setIds((prev) => prev.filter((candidate) => candidate !== step.id));
      }, step.afterMs);
      pruneTimers.set(step.id, handle);
    }
  };
  createEffect(
    () => cues(),
    (next) => {
      apply(next);
    },
  );
  onCleanup(() => {
    cancelEnterFrames();
    for (const handle of settleTimers.values()) window.clearTimeout(handle);
    for (const handle of pruneTimers.values()) window.clearTimeout(handle);
    settleTimers.clear();
    pruneTimers.clear();
  });
  return {
    ids,
    get: (id) => {
      const read = signals.get(id)![0];
      return () => read().value;
    },
  };
}

function sameIds(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}
