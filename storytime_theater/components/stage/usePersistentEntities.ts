import { createEffect, createSignal, onCleanup, type Accessor, type Signal } from "solid-js";
import type { EntityLifecycle, PruneStep } from "../../model/stageDiff";

interface StageEntityDiff<T extends { id: string; lifecycle: EntityLifecycle }> {
  ids: string[];
  immediate: Record<string, T>;
  nextFrame: Record<string, T>;
  settle: Array<{ id: string; afterMs: number; settled: T }>;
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
  let enterFrame: number | null = null;
  const upsert = (entity: T): void => {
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
  const cancelEnterFrame = (): void => {
    if (enterFrame === null) return;
    window.cancelAnimationFrame(enterFrame);
    enterFrame = null;
  };
  const apply = (nextCues: TCue[]): void => {
    cancelEnterFrame();
    const result = diff(current, nextCues);
    for (const id of result.ids) {
      const entity = result.immediate[id];
      if (!entity) continue;
      if (entity.lifecycle !== "exiting") clearTimer(pruneTimers, id);
      clearTimer(settleTimers, id);
      upsert(entity);
    }
    setIds((prev) => (sameIds(prev, result.ids) ? prev : result.ids));
    const entering = Object.values(result.nextFrame);
    if (entering.length > 0) {
      enterFrame = window.requestAnimationFrame(() => {
        enterFrame = null;
        for (const target of entering) {
          if (current[target.id]?.lifecycle === "entering") upsert(target);
        }
      });
    }
    for (const step of result.settle) {
      const handle = window.setTimeout(() => {
        settleTimers.delete(step.id);
        const latest = current[step.id];
        if (latest && latest.lifecycle !== "exiting") upsert(step.settled);
      }, step.afterMs);
      settleTimers.set(step.id, handle);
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
    cancelEnterFrame();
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
