/**
 * Decides which line is spoken. Only one is spoken at a time, and its kind says what happens to
 * the line before it:
 *
 * - `answer` is what a tap says. It cuts in, so that every tap is answered at once.
 * - `correction` explains a mistake. It cuts in, and answers are ignored while it begins.
 * - `celebration` cuts in, but lets an earlier celebration or the start of a correction finish.
 * - `prompt` asks a question. It cuts in.
 */
const REPEAT_REST_MS = 350;

export type VoiceKind = "answer" | "correction" | "celebration" | "prompt";

export interface QueuedLineRequest<P> {
  kind: VoiceKind;
  parts: P;
  key?: string;
  lockMs?: number;
}

export interface VoiceQueueOptions {
  now?: () => number;
  onBusyChange?: (busy: boolean) => void;
}

interface QueuedLine<P> {
  kind: VoiceKind;
  parts: P;
  key: string;
  controller: AbortController;
}

export class VoiceQueue<P> {
  private readonly speak: (parts: P, signal: AbortSignal) => Promise<void>;
  private readonly now: () => number;
  private readonly onBusyChange?: (busy: boolean) => void;
  private current: QueuedLine<P> | null = null;
  private waiting: QueuedLine<P>[] = [];
  private correctionEnds = 0;
  private busy = false;
  private idleWaiters: (() => void)[] = [];
  private last = { key: "", at: -Infinity };

  /** `speak(parts, signal)` says one line and stops early when `signal` aborts. */
  constructor(speak: (parts: P, signal: AbortSignal) => Promise<void>, options: VoiceQueueOptions = {}) {
    this.speak = speak;
    this.now = options.now ?? (() => performance.now());
    this.onBusyChange = options.onBusyChange;
  }

  get isBusy(): boolean {
    return this.busy;
  }

  /** Resolves once the active line and any queued lines finish or are stopped. */
  whenIdle(): Promise<void> {
    if (!this.busy && this.current === null && this.waiting.length === 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.idleWaiters.push(resolve);
    });
  }

  /** Lines with the same `key` are not said twice in a row. */
  say({ kind, parts, key = "", lockMs = 280 }: QueuedLineRequest<P>): void {
    const now = this.now();
    if (key && this.isRepeat(key, now)) return;
    const isProtected = now < this.correctionEnds;
    if (kind === "answer" && isProtected) return;
    if (key) this.last = { key, at: now };
    const line: QueuedLine<P> = { kind, parts, key, controller: new AbortController() };
    if (kind === "celebration" && this.current && (isProtected || this.current.kind === "celebration")) {
      // Queue celebrations behind active corrections or earlier celebrations so praise is never clipped.
      this.waiting.push(line);
      return;
    }
    this.cancelActive();
    if (kind === "correction") this.correctionEnds = now + lockMs;
    void this.start(line);
  }

  /** Cancels active and queued speech immediately and notifies listeners that the queue is idle. */
  stop(): void {
    this.cancelActive();
    this.setBusy(false);
  }

  private cancelActive(): void {
    this.waiting = [];
    this.correctionEnds = 0;
    this.current?.controller.abort();
    this.current = null;
  }

  private isRepeat(key: string, now: number): boolean {
    return (
      this.current?.key === key ||
      this.waiting.some((line) => line.key === key) ||
      (this.last.key === key && now - this.last.at < REPEAT_REST_MS)
    );
  }

  private setBusy(next: boolean): void {
    if (next === this.busy) return;
    this.busy = next;
    this.onBusyChange?.(next);
    if (next) return;
    const waiters = this.idleWaiters;
    this.idleWaiters = [];
    for (const resolve of waiters) resolve();
  }

  private async start(line: QueuedLine<P>): Promise<void> {
    this.current = line;
    this.setBusy(true);
    try {
      await this.speak(line.parts, line.controller.signal);
    } finally {
      if (this.current === line) {
        const next = this.waiting.shift();
        if (next) {
          void this.start(next);
        } else {
          this.current = null;
          this.setBusy(false);
        }
      }
    }
  }
}
