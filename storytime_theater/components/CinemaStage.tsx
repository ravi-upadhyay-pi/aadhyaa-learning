import { For, Show, createEffect, createMemo, createSignal, untrack, type Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";
import { pickResponsiveUrl, resolveActorFrame, responsiveSrcSet, storyAsset } from "../model/engine";
import type { StageActor, StageMood, StageTransition, StoryScene } from "../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import { StageEffects } from "./StageEffects";
import styles from "./CinemaStage.module.css";

export interface CinemaStageProps {
  storyId: string;
  scene: StoryScene;
  paused: boolean;
  playbackMs?: number;
  replaySeq?: number;
}

interface PlateSlot {
  key: string;
  src: string;
  srcSet: string;
  alt: string;
  mood: StageMood;
  transition: StageTransition;
  shake: boolean;
  vars: Record<string, string>;
}

/** Dual-layer full-bleed stage with responsive WebP tiers, camera choreography, mood lighting, and animated actors. */
export function CinemaStage(props: CinemaStageProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const initialSlot = untrack(() =>
    toPlateSlot(props.storyId, props.scene, assetBase, props.replaySeq ?? 0),
  );
  const [slot0, setSlot0] = createSignal<PlateSlot | null>(initialSlot);
  const [slot1, setSlot1] = createSignal<PlateSlot | null>(null);
  const [active, setActive] = createSignal<0 | 1>(0);
  createEffect(
    () => `${props.storyId}:${props.scene.id}:${props.replaySeq ?? 0}`,
    (nextKey) => {
      const currentActive = untrack(active);
      const currentSlot = untrack(currentActive === 0 ? slot0 : slot1);
      if (currentSlot?.key === nextKey) return;
      const incoming = toPlateSlot(
        props.storyId,
        untrack(() => props.scene),
        assetBase,
        untrack(() => props.replaySeq ?? 0),
      );
      if (currentActive === 0) {
        setSlot1(incoming);
        setActive(1);
      } else {
        setSlot0(incoming);
        setActive(0);
      }
    },
  );
  const renderLayer = (index: 0 | 1, slot: Accessor<PlateSlot | null>): JSX.Element => (
    <div
      class={[
        styles.layer,
        styles[transitionClass(slot()?.transition ?? "crossfade")],
        { [styles.layerActive]: active() === index },
      ]}
      data-active={active() === index ? "true" : "false"}
      aria-hidden={active() !== index ? "true" : undefined}
    >
      <Show when={slot()} keyed>
        {(entry) => (
          <div class={[styles.cameraFrame, { [styles.shake]: entry.shake }]}>
            <img
              class={styles.plate}
              src={entry.src}
              srcset={entry.srcSet}
              sizes="100vw"
              alt={active() === index ? entry.alt : ""}
              style={entry.vars}
              data-scene-key={entry.key}
              decoding="async"
              draggable={false}
            />
          </div>
        )}
      </Show>
    </div>
  );
  const actorKey = createMemo((): string | null => `${props.storyId}:${props.scene.id}:${props.replaySeq ?? 0}`);
  return (
    <div
      class={styles.stage}
      data-testid="cinema-stage"
      data-paused={props.paused ? "true" : "false"}
      data-scene-id={props.scene.id}
    >
      {renderLayer(0, slot0)}
      {renderLayer(1, slot1)}
      <div
        class={[styles.moodOverlay, styles[moodClass(props.scene.mood ?? "normal")]]}
        aria-hidden="true"
      />
      <StageEffects effects={props.scene.effects ?? []} paused={props.paused} />
      <For each={[actorKey()]}>
        {() => (
          <div class={styles.actorLayer} data-testid="actor-layer" aria-hidden="true">
            <For each={props.scene.actors ?? []}>
              {(actor) => <ActorSprite actor={actor} assetBase={assetBase} playbackMs={props.playbackMs ?? 0} />}
            </For>
          </div>
        )}
      </For>
      <div class={styles.featherBottom} aria-hidden="true" />
    </div>
  );
}

function ActorSprite(props: { actor: StageActor; assetBase: string; playbackMs: number }): JSX.Element {
  const frame = () => resolveActorFrame(props.actor, props.playbackMs);
  const sprite = () => frame()?.sprite ?? props.actor.sprite;
  const motion = () => frame()?.motion ?? props.actor.motion;
  const x = () => frame()?.x ?? props.actor.x;
  const y = () => frame()?.y ?? props.actor.y;
  const scale = () => frame()?.scale ?? props.actor.scale;
  const flip = () => frame()?.flip ?? props.actor.flip;
  const glow = () => frame()?.glow ?? props.actor.glow;
  const anchorStyle = (): Record<string, string> => ({
    left: `${x()}%`,
    bottom: `${100 - y()}%`,
    height: `${Math.round(scale() * 48)}%`,
    "z-index": String(props.actor.z ?? 2),
    "--actor-delay": `${props.actor.delayMs ?? 0}ms`,
    "--actor-opacity": String(props.actor.opacity ?? 1),
  });
  return (
    <div class={styles.actorAnchor} style={anchorStyle()} data-actor-id={props.actor.id} data-actor-sprite={sprite()}>
      <div class={[styles.actorMotion, styles[motionClass(motion())]]}>
        <img
          class={[
            styles.actorImg,
            { [styles.actorFlip]: Boolean(flip()) },
            glow() ? styles[glowClass(glow()!)] : "",
          ]}
          src={storyAsset(sprite(), props.assetBase)}
          alt=""
          decoding="async"
          draggable={false}
        />
      </div>
    </div>
  );
}

function toPlateSlot(
  storyId: string,
  scene: StoryScene,
  assetBase: string,
  replaySeq: number,
): PlateSlot {
  const { startScale, endScale, startX, startY, endX, endY, focalX, focalY, durationMs, preset } =
    scene.camera;
  const cssW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  return {
    key: `${storyId}:${scene.id}:${replaySeq}`,
    src: pickResponsiveUrl(scene.bg, cssW, dpr, assetBase),
    srcSet: responsiveSrcSet(scene.bg, assetBase),
    alt: scene.alt,
    mood: scene.mood ?? "normal",
    transition: scene.transition ?? "crossfade",
    shake: preset === "shake",
    vars: {
      "--focal-x": `${focalX}%`,
      "--focal-y": `${focalY}%`,
      "--kb-ss": String(startScale),
      "--kb-es": String(endScale),
      "--kb-sx": `${startX}%`,
      "--kb-sy": `${startY}%`,
      "--kb-ex": `${endX}%`,
      "--kb-ey": `${endY}%`,
      "--kb-dur": `${durationMs}ms`,
    },
  };
}

function transitionClass(transition: StageTransition): string {
  if (transition === "wipe-left") return "transWipeLeft";
  if (transition === "wipe-right") return "transWipeRight";
  if (transition === "zoom-fade") return "transZoomFade";
  return "transCrossfade";
}

function moodClass(mood: StageMood): string {
  if (mood === "warm-gold") return "moodWarmGold";
  if (mood === "divine") return "moodDivine";
  if (mood === "cool-mist") return "moodCoolMist";
  if (mood === "gloom") return "moodGloom";
  if (mood === "sunset") return "moodSunset";
  if (mood === "twilight") return "moodTwilight";
  if (mood === "joy") return "moodJoy";
  return "moodNormal";
}

function motionClass(motion: StageActor["motion"]): string {
  switch (motion) {
    case "breathe": return "motBreathe";
    case "enter-left": return "motEnterLeft";
    case "enter-right": return "motEnterRight";
    case "exit-left": return "motExitLeft";
    case "exit-right": return "motExitRight";
    case "hop": return "motHop";
    case "bounce": return "motBounce";
    case "fly-arc": return "motFlyArc";
    case "wave": return "motWave";
    case "tilt": return "motTilt";
    case "shrink-sad": return "motShrinkSad";
    case "glow-pulse": return "motGlowPulse";
    default: return "motIdleBob";
  }
}

function glowClass(glow: NonNullable<StageActor["glow"]>): string {
  if (glow === "gold") return "glowGold";
  if (glow === "arrow") return "glowArrow";
  if (glow === "warn") return "glowWarn";
  return "glowSoft";
}
