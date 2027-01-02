import { For, Match, Show, Switch, createEffect, createMemo, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { resolveWordPlacement, resolveWordVariant, type WordPlacement } from "../model/engine";
import type { StoryScene, WordPopCue } from "../model/types";
import styles from "./WordPopLayer.module.css";

export interface WordPopLayerProps {
  scene: StoryScene;
  cue: WordPopCue | null;
  playbackMs: number;
  onTap: (cue: WordPopCue) => void;
}

const SPARK_RING: readonly [number, number, string][] = [
  [-58, -38, "#fde047"],
  [0, -62, "#fffdf4"],
  [58, -36, "#fb923c"],
  [-68, 8, "#fb923c"],
  [68, 10, "#fde047"],
  [-42, 46, "#fffdf4"],
  [44, 46, "#5ce1e6"],
];

const TILE_TILTS = [-5, 3, -4, 3.5] as const;

function stickerArc(index: number, length: number): number {
  const mid = (length - 1) / 2;
  const norm = mid === 0 ? 0 : (index - mid) / mid;
  return Math.round(norm * norm * 6 - 3);
}

function stickerTilt(index: number, length: number): number {
  const mid = (length - 1) / 2;
  const norm = mid === 0 ? 0 : (index - mid) / mid;
  return (index % 2 === 0 ? -1 : 1) * (2.6 + (index % 3) * 0.9) + norm * 1.4;
}

/** Option E Smart Hybrid word pop-in overlay (3D CVC tiles, die-cut sticker, comic bubble, SFX burst). */
export function WordPopLayer(props: WordPopLayerProps): JSX.Element {
  const [tapped, setTapped] = createSignal(false);
  const activeEntry = createMemo(() => {
    const c = props.cue;
    return c ? { key: `${props.scene.id}:${c.mode}:${c.word}:${c.startMs}`, cue: c } : null;
  });
  createEffect(
    () => activeEntry()?.key,
    () => {
      setTapped(false);
    },
  );
  const placement = createMemo((): WordPlacement | null => {
    const c = props.cue;
    if (!c) return null;
    const w = typeof window !== "undefined" ? window.innerWidth : 1280;
    const h = typeof window !== "undefined" ? window.innerHeight : 720;
    return resolveWordPlacement(props.scene, c, props.playbackMs, w, h);
  });
  const handleTap = (cue: WordPopCue): void => {
    setTapped(false);
    queueMicrotask(() => setTapped(true));
    props.onTap(cue);
  };
  return (
    <div class={styles.layer} data-testid="word-pop-layer" aria-live="polite">
      <VinylDiecutFilter />
      <For each={activeEntry() ? [activeEntry()!] : []}>
        {(entry) => {
          const cue = entry.cue;
          const variant = resolveWordVariant(cue);
          const cueMs = Math.max(900, cue.endMs - cue.startMs);
          const label =
            cue.mode === "kannada" && cue.meaning
              ? `${cue.word} ${cue.meaning}`
              : `Word: ${cue.word}`;
          const pos = () => placement();
          return (
            <>
              <Show when={variant === "tiles" ? pos()?.pointerTarget : undefined}>
                {(tgt) => (
                  <MarchingPointer
                    fromX={pos()?.x ?? 50}
                    fromY={pos()?.y ?? 26}
                    toX={tgt().x}
                    toY={tgt().y}
                  />
                )}
              </Show>
              <button
                type="button"
                class={styles.anchor}
                style={{
                  left: `${pos()?.x ?? 50}%`,
                  top: `${pos()?.y ?? 26}%`,
                  "--cue-ms": `${cueMs}ms`,
                  "--word-tilt": `${(pos()?.tiltDeg ?? 0).toFixed(1)}deg`,
                }}
                data-testid="word-pop-card"
                data-word-mode={cue.mode}
                data-word-variant={variant}
                data-word-tier={String(pos()?.tier ?? 3)}
                aria-label={label}
                onClick={() => handleTap(cue)}
              >
                <span class={[styles.tapWrap, { [styles.tapped]: tapped() }]}>
                  <span class={styles.sparkRing} aria-hidden="true">
                    <For each={SPARK_RING}>
                      {([tx, ty, color]) => (
                        <i class={styles.sp} style={{ "--tx": `${tx}px`, "--ty": `${ty}px`, "--sp-c": color }} />
                      )}
                    </For>
                  </span>
                  <Switch>
                    <Match when={variant === "tiles"}>
                      <SoundTiles cue={cue} />
                    </Match>
                    <Match when={variant === "bubble"}>
                      <SpeechBubble cue={cue} tailDir={pos()?.tailDir ?? "center"} />
                    </Match>
                    <Match when={variant === "burst"}>
                      <ComicBurst cue={cue} />
                    </Match>
                    <Match when={variant === "sticker"}>
                      <DiecutSticker cue={cue} />
                    </Match>
                  </Switch>
                </span>
              </button>
            </>
          );
        }}
      </For>
    </div>
  );
}

function SoundTiles(props: { cue: WordPopCue }): JSX.Element {
  const phonemes = props.cue.phonemes?.length ? props.cue.phonemes : [...props.cue.word.toLowerCase()];
  return (
    <span class={styles.tilesWrap}>
      <span class={styles.tilesRow}>
        <For each={phonemes}>
          {(ch, i) => (
            <span
              class={[styles.tile, styles[`tileColor${i() % 3}`]]}
              style={{ "--i": String(i()), "--tilt": `${TILE_TILTS[i() % TILE_TILTS.length]}deg` }}
            >
              <span class={styles.tileSheen} aria-hidden="true" />
              <span class={styles.tileChar}>{ch.toLowerCase()}</span>
              <span class={styles.tileDot} aria-hidden="true" />
            </span>
          )}
        </For>
      </span>
    </span>
  );
}

function DiecutSticker(props: { cue: WordPopCue }): JSX.Element {
  const chars = () => [...props.cue.word.toLowerCase()];
  return (
    <span class={styles.stickerWrap}>
      <SparkleStar class={styles.stStar1} />
      <SparkleStar class={styles.stStar2} />
      <SparkleStar class={styles.stStar3} />
      <span class={styles.stickerRow}>
        <For each={chars()}>
          {(ch, i) => (
            <span
              class={styles.stickerCh}
              style={{
                "--i": String(i()),
                "--arc": `${stickerArc(i(), chars().length)}px`,
                "--tilt": `${stickerTilt(i(), chars().length).toFixed(1)}deg`,
              }}
            >
              <span class={styles.stickerStk} aria-hidden="true">{ch}</span>
              <span class={styles.stickerFl}>{ch}</span>
            </span>
          )}
        </For>
      </span>
    </span>
  );
}

function SpeechBubble(props: { cue: WordPopCue; tailDir: "left" | "center" | "right" }): JSX.Element {
  const tailShift = () =>
    props.tailDir === "left"
      ? "translateX(-22px) scaleX(-1)"
      : props.tailDir === "right"
        ? "translateX(22px)"
        : "none";
  return (
    <span class={styles.bubbleWrap}>
      <SparkleStar class={styles.bbStar1} />
      <SparkleStar class={styles.bbStar2} />
      <span class={styles.bubbleBody}>
        <span class={[styles.bubbleWordWrap, { [styles.bubbleWordLong]: props.cue.word.length >= 10 }]}>
          <span class={styles.bubbleWordStk} aria-hidden="true">{props.cue.word}</span>
          <span class={styles.bubbleWordFl}>{props.cue.word}</span>
        </span>
        <Show when={props.cue.meaning}>
          <span class={styles.bubbleMeaning}>{props.cue.meaning}</span>
        </Show>
        <Show when={props.cue.phrase}>
          <span class={styles.bubblePhrase}>“{props.cue.phrase}”</span>
        </Show>
      </span>
      <svg
        class={styles.bubbleTail}
        style={{ transform: tailShift() }}
        viewBox="0 0 38 28"
        aria-hidden="true"
      >
        <path
          d="M6 0 C8 14, 18 22, 32 26 C23 18, 22 10, 27 0 Z"
          fill="#fef3c7"
          stroke="#2d1b12"
          stroke-width="3.6"
          stroke-linejoin="round"
        />
        <rect x="6" y="-2" width="21" height="5" fill="#fef3c7" />
      </svg>
    </span>
  );
}

function ComicBurst(props: { cue: WordPopCue }): JSX.Element {
  return (
    <span class={styles.burstOuter}>
      <span class={styles.speedLines} aria-hidden="true" />
      <span class={styles.burstWrap}>
        <SparkleStar class={styles.brStar1} />
        <SparkleStar class={styles.brStar2} />
        <SparkleStar class={styles.brStar3} />
        <span class={styles.burstInk}>
          <span class={styles.burstFill}>
            <span class={styles.burstWordWrap}>
              <span class={styles.burstWordStk} aria-hidden="true">{props.cue.word}</span>
              <span class={styles.burstWordFl}>{props.cue.word}</span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

function MarchingPointer(props: { fromX: number; fromY: number; toX: number; toY: number }): JSX.Element {
  const sx = () => (props.fromX / 100) * 160;
  const sy = () => ((props.fromY + 11) / 100) * 90;
  const tx = () => (props.toX / 100) * 160;
  const ty = () => (props.toY / 100) * 90;
  const path = () => {
    const x0 = sx();
    const y0 = sy();
    const x1 = tx();
    const y1 = ty();
    const cx = (x0 + x1) / 2 + (x0 >= x1 ? 7 : -7);
    const cy = (y0 + y1) / 2;
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  return (
    <svg class={styles.pointerSvg} viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
      <path class={styles.dashedPointer} vector-effect="non-scaling-stroke" d={path()} />
      <circle
        class={styles.dashedDot}
        cx={tx().toFixed(1)}
        cy={ty().toFixed(1)}
        r="1.3"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  );
}

function SparkleStar(props: { class?: string }): JSX.Element {
  return (
    <svg class={[styles.sparkleStar, props.class]} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z"
        fill="#fffdf4"
        stroke="#2d1b12"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/** Shared smooth anti-aliased cream-vinyl die-cut contour filter (blur + steep linear transfer). */
function VinylDiecutFilter(): JSX.Element {
  return (
    <svg width="0" height="0" class={styles.hiddenDefs} aria-hidden="true">
      <defs>
        <filter id="vinyl-diecut" x="-32%" y="-32%" width="164%" height="174%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="4.8" result="blurCream" />
          <feComponentTransfer in="blurCream" result="maskCream">
            <feFuncA type="linear" slope="18" intercept="-2.4" />
          </feComponentTransfer>
          <feFlood flood-color="#fffdf4" flood-opacity="1" result="colCream" />
          <feComposite in="colCream" in2="maskCream" operator="in" result="creamHalo" />
          <feGaussianBlur in="maskCream" stdDeviation="2.1" result="blurInk" />
          <feComponentTransfer in="blurInk" result="maskInk">
            <feFuncA type="linear" slope="22" intercept="-4.2" />
          </feComponentTransfer>
          <feFlood flood-color="#2d1b12" flood-opacity="1" result="colInk" />
          <feComposite in="colInk" in2="maskInk" operator="in" result="inkHalo" />
          <feOffset in="inkHalo" dx="2.5" dy="4.5" result="inkShadow" />
          <feMerge>
            <feMergeNode in="inkShadow" />
            <feMergeNode in="inkHalo" />
            <feMergeNode in="creamHalo" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
