import { For, Match, Show, Switch, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HelperAvatar } from "@aadhyaa/ui";
import { backdropAssetPath, propAssetPath, puppetAssetPath, puppetImageByName } from "../model/engine";
import type {
  Atmosphere,
  MotionKind,
  PropCue,
  PuppetCue,
  TheaterPhase,
  WordLang,
  WordPopDef,
  WordPopStyle,
} from "../model/types";
import styles from "./Stage.module.css";

export interface StageProps {
  backdrop: string;
  atmosphere: Atmosphere;
  puppets: PuppetCue[];
  propsList: PropCue[];
  activeSpeaker: string;
  curtainOpen: boolean;
  phase: TheaterPhase;
  wordPop: WordPopDef | null;
  wordLang: WordLang;
  beatSeq: number;
  onTapPuppet: (puppetId: string) => void;
  onTapProp: (propId: string) => void;
  onTapBarnaby: () => void;
  onTapWordPop: (pop: WordPopDef) => void;
}

interface ParticleSpec {
  left: string;
  top: string;
  delay: string;
  dur: string;
}

interface TapState {
  id: string;
  seq: number;
}

const SLOT_X = [18, 39, 61, 82] as const;
const SPARKLE_ANGLES = [-48, -16, 18, 48] as const;

const SUNBEAM_MOTES: readonly ParticleSpec[] = [
  { left: "20%", top: "18%", delay: "0s", dur: "6.4s" },
  { left: "35%", top: "12%", delay: "1.1s", dur: "7.2s" },
  { left: "51%", top: "22%", delay: "0.6s", dur: "5.8s" },
  { left: "66%", top: "16%", delay: "1.9s", dur: "6.9s" },
  { left: "79%", top: "24%", delay: "0.4s", dur: "6.1s" },
  { left: "30%", top: "36%", delay: "2.6s", dur: "7.5s" },
  { left: "58%", top: "34%", delay: "1.6s", dur: "6.3s" },
  { left: "72%", top: "40%", delay: "2.2s", dur: "6.8s" },
];

const PETAL_SPECS: readonly ParticleSpec[] = [
  { left: "12%", top: "-6%", delay: "0s", dur: "7.4s" },
  { left: "24%", top: "-10%", delay: "1.3s", dur: "8.2s" },
  { left: "37%", top: "-8%", delay: "2.5s", dur: "6.9s" },
  { left: "49%", top: "-12%", delay: "0.8s", dur: "7.8s" },
  { left: "61%", top: "-6%", delay: "3.1s", dur: "8.4s" },
  { left: "73%", top: "-9%", delay: "1.9s", dur: "7.1s" },
  { left: "85%", top: "-7%", delay: "0.4s", dur: "7.6s" },
  { left: "31%", top: "-14%", delay: "4.2s", dur: "8.6s" },
  { left: "68%", top: "-11%", delay: "3.6s", dur: "7.3s" },
];

const RAINDROP_SPECS: readonly ParticleSpec[] = [
  { left: "9%", top: "-10%", delay: "0s", dur: "1.55s" },
  { left: "17%", top: "-16%", delay: "0.35s", dur: "1.45s" },
  { left: "26%", top: "-12%", delay: "0.7s", dur: "1.65s" },
  { left: "34%", top: "-18%", delay: "0.18s", dur: "1.5s" },
  { left: "43%", top: "-10%", delay: "0.95s", dur: "1.6s" },
  { left: "52%", top: "-15%", delay: "0.48s", dur: "1.42s" },
  { left: "60%", top: "-12%", delay: "1.1s", dur: "1.7s" },
  { left: "68%", top: "-18%", delay: "0.26s", dur: "1.52s" },
  { left: "76%", top: "-11%", delay: "0.82s", dur: "1.58s" },
  { left: "84%", top: "-16%", delay: "0.62s", dur: "1.48s" },
  { left: "91%", top: "-13%", delay: "1.22s", dur: "1.64s" },
  { left: "48%", top: "-14%", delay: "1.34s", dur: "1.5s" },
];

const FIREFLY_SPECS: readonly ParticleSpec[] = [
  { left: "14%", top: "24%", delay: "0s", dur: "4.6s" },
  { left: "26%", top: "42%", delay: "1.2s", dur: "5.4s" },
  { left: "38%", top: "20%", delay: "0.6s", dur: "4.9s" },
  { left: "49%", top: "36%", delay: "2.1s", dur: "5.8s" },
  { left: "61%", top: "26%", delay: "1.5s", dur: "4.5s" },
  { left: "73%", top: "40%", delay: "0.9s", dur: "5.2s" },
  { left: "84%", top: "22%", delay: "2.4s", dur: "4.8s" },
  { left: "21%", top: "54%", delay: "1.8s", dur: "5.6s" },
  { left: "56%", top: "50%", delay: "0.3s", dur: "5.1s" },
  { left: "79%", top: "56%", delay: "2.8s", dur: "4.7s" },
];

const STAR_SPECS: readonly ParticleSpec[] = [
  { left: "11%", top: "12%", delay: "0s", dur: "2.8s" },
  { left: "19%", top: "22%", delay: "0.9s", dur: "3.4s" },
  { left: "28%", top: "10%", delay: "1.6s", dur: "2.6s" },
  { left: "37%", top: "18%", delay: "0.4s", dur: "3.1s" },
  { left: "46%", top: "11%", delay: "1.9s", dur: "2.9s" },
  { left: "55%", top: "20%", delay: "0.7s", dur: "3.5s" },
  { left: "64%", top: "12%", delay: "1.3s", dur: "2.7s" },
  { left: "73%", top: "24%", delay: "2.2s", dur: "3.2s" },
  { left: "82%", top: "13%", delay: "0.5s", dur: "2.8s" },
  { left: "89%", top: "21%", delay: "1.7s", dur: "3.3s" },
  { left: "33%", top: "30%", delay: "2.4s", dur: "3.6s" },
  { left: "69%", top: "32%", delay: "1.1s", dur: "3.0s" },
];

const MOTION_CLASS: Record<MotionKind, string> = {
  idle_breathe: styles.motionIdleBreathe,
  enter_pop: styles.motionEnterPop,
  enter_slide_l: styles.motionEnterSlideL,
  enter_slide_r: styles.motionEnterSlideR,
  exit_drop: styles.motionExitDrop,
  talk_bob: styles.motionTalkBob,
  hop_happy: styles.motionHopHappy,
  tilt_surprised: styles.motionTiltSurprised,
  wobble_uhoh: styles.motionWobbleUhoh,
  droop_sad: styles.motionDroopSad,
  firm_stand: styles.motionFirmStand,
};

const WORD_STYLE_CLASS: Record<WordPopStyle, string> = {
  burst: styles.wordPopBurst,
  splash: styles.wordPopSplash,
  sparkle: styles.wordPopSparkle,
};

export function Stage(props: StageProps): JSX.Element {
  const [prevBackdrop, setPrevBackdrop] = createSignal<string | null>(null);
  const [bouncedPuppet, setBouncedPuppet] = createSignal<TapState | null>(null);
  const [bouncedProp, setBouncedProp] = createSignal<TapState | null>(null);
  createEffect(
    () => props.backdrop,
    (next, prev) => {
      if (prev === undefined || next === prev) return;
      setPrevBackdrop(prev);
      const id = window.setTimeout(() => setPrevBackdrop(null), 580);
      return () => window.clearTimeout(id);
    },
  );
  createEffect(
    () => bouncedPuppet(),
    (tap) => {
      if (!tap) return;
      const id = window.setTimeout(() => {
        setBouncedPuppet((cur) => (cur?.seq === tap.seq ? null : cur));
      }, 580);
      return () => window.clearTimeout(id);
    },
  );
  createEffect(
    () => bouncedProp(),
    (tap) => {
      if (!tap) return;
      const id = window.setTimeout(() => {
        setBouncedProp((cur) => (cur?.seq === tap.seq ? null : cur));
      }, 580);
      return () => window.clearTimeout(id);
    },
  );
  const handlePuppetTap = (id: string): void => {
    setBouncedPuppet((prev) => ({ id, seq: (prev?.seq ?? 0) + 1 }));
    props.onTapPuppet(id);
  };
  const handlePropTap = (id: string): void => {
    setBouncedProp((prev) => ({ id, seq: (prev?.seq ?? 0) + 1 }));
    props.onTapProp(id);
  };
  const showBarnabyBox = (): boolean =>
    props.phase === "pause" ||
    props.phase === "reply" ||
    props.phase === "rewind" ||
    props.phase === "curtain_call" ||
    props.activeSpeaker === "barnaby";
  return (
    <div
      class={styles.theaterFrame}
      data-phase={props.phase}
      data-backdrop={props.backdrop}
    >
      <div class={styles.stageViewport}>
        <Show when={prevBackdrop()}>
          {(outgoing) => (
            <img
              class={styles.backdropLeaving}
              src={backdropAssetPath(outgoing())}
              alt=""
              draggable={false}
            />
          )}
        </Show>
        <img
          class={[styles.backdrop, { [styles.backdropEntering]: Boolean(prevBackdrop()) }]}
          src={backdropAssetPath(props.backdrop)}
          alt=""
          draggable={false}
        />
        <Show when={prevBackdrop()}>
          <div class={styles.travelShimmer} aria-hidden="true" />
        </Show>
        <div
          class={[styles.atmosphere, atmosphereTintClass(props.atmosphere)]}
          data-testid="atmosphere-layer"
          data-atmosphere={props.atmosphere}
          aria-hidden="true"
        >
          <Switch>
            <Match when={props.atmosphere === "sunbeams"}>
              <div class={styles.sunbeamRays} />
              <For each={SUNBEAM_MOTES}>
                {(mote) => <span class={styles.dustMote} style={particleStyle(mote)} />}
              </For>
            </Match>
            <Match when={props.atmosphere === "petals"}>
              <For each={PETAL_SPECS}>
                {(petal, idx) => (
                  <span
                    class={[styles.petal, idx() % 2 === 1 ? styles.petalPeach : styles.petalRose]}
                    style={particleStyle(petal)}
                  />
                )}
              </For>
            </Match>
            <Match when={props.atmosphere === "raindrops"}>
              <For each={RAINDROP_SPECS}>
                {(drop) => <span class={styles.raindrop} style={particleStyle(drop)} />}
              </For>
            </Match>
            <Match when={props.atmosphere === "fireflies"}>
              <For each={FIREFLY_SPECS}>
                {(fly) => <span class={styles.firefly} style={particleStyle(fly)} />}
              </For>
            </Match>
            <Match when={props.atmosphere === "stars"}>
              <For each={STAR_SPECS}>
                {(star) => <span class={styles.nightStar} style={particleStyle(star)} />}
              </For>
            </Match>
          </Switch>
        </div>
        <div class={styles.propsLayer}>
          <For each={props.propsList}>
            {(prop) => {
              const isBounced = () => bouncedProp()?.id === prop.id;
              return (
                <button
                  type="button"
                  class={[styles.propRig, { [styles.propBounced]: isBounced() }]}
                  style={{ left: slotLeft(prop.slot) }}
                  data-prop={prop.id}
                  data-bounced={isBounced() ? "true" : undefined}
                  aria-label={propAriaLabel(prop.id)}
                  onClick={() => handlePropTap(prop.id)}
                >
                  <img
                    class={styles.propImg}
                    src={propAssetPath(prop.id)}
                    alt=""
                    draggable={false}
                  />
                  <Show when={isBounced()}>
                    <span class={styles.tapBurst} aria-hidden="true">
                      <For each={SPARKLE_ANGLES}>
                        {(deg) => (
                          <span class={styles.tapSparkle} style={{ "--spark-angle": `${deg}deg` }} />
                        )}
                      </For>
                    </span>
                  </Show>
                  <span class={[styles.stick, styles.stickProp]} aria-hidden="true" />
                </button>
              );
            }}
          </For>
        </div>
        <div class={styles.puppetsLayer}>
          <For each={props.puppets}>
            {(puppet) => {
              const isSpeaking = () => props.activeSpeaker === puppet.id;
              const isBounced = () => bouncedPuppet()?.id === puppet.id;
              return (
                <button
                  type="button"
                  class={[
                    styles.puppetRig,
                    MOTION_CLASS[puppet.motion],
                    {
                      [styles.puppetUpstage]: puppet.track === "upstage",
                      [styles.puppetSpeaking]: isSpeaking(),
                      [styles.puppetBounced]: isBounced(),
                    },
                  ]}
                  style={{ left: slotLeft(puppet.slot) }}
                  data-puppet={puppet.id}
                  data-expr={puppet.expr ?? "happy"}
                  data-bounced={isBounced() ? "true" : undefined}
                  aria-label={puppet.id}
                  onClick={() => handlePuppetTap(puppet.id)}
                >
                  <div class={[styles.puppetBody, { [styles.flipLeft]: puppet.facing === "left" }]}>
                    <img
                      class={styles.puppetImg}
                      src={puppetAssetPath(puppet)}
                      alt=""
                      draggable={false}
                    />
                  </div>
                  <Show when={isBounced()}>
                    <span class={styles.tapBurst} aria-hidden="true">
                      <For each={SPARKLE_ANGLES}>
                        {(deg) => (
                          <span class={styles.tapSparkle} style={{ "--spark-angle": `${deg}deg` }} />
                        )}
                      </For>
                    </span>
                  </Show>
                  <span class={styles.stick} aria-hidden="true" />
                </button>
              );
            }}
          </For>
        </div>
        <Show when={props.wordPop}>
          {(pop) => {
            const primaryText = () =>
              props.wordLang === "kn" && pop().kn ? pop().kn! : pop().text;
            const secondaryKn = () =>
              props.wordLang === "both" && pop().kn ? pop().kn! : null;
            const primaryLang = () =>
              props.wordLang === "kn" && pop().kn ? "kn" : "en";
            return (
              <button
                type="button"
                class={[styles.wordPop, WORD_STYLE_CLASS[pop().style]]}
                style={{ left: slotLeft(pop().slot) }}
                data-testid="word-pop"
                lang={primaryLang()}
                onClick={() => props.onTapWordPop(pop())}
              >
                <span class={styles.wordPopMain}>{primaryText()}</span>
                <Show when={secondaryKn()}>
                  {(kn) => (
                    <span class={styles.wordPopSub} lang="kn">
                      {kn()}
                    </span>
                  )}
                </Show>
              </button>
            );
          }}
        </Show>
        <div class={styles.apron} aria-hidden="true">
          <div class={styles.footlights}>
            <span class={styles.footlight} />
            <span class={styles.footlight} />
            <span class={styles.footlight} />
            <span class={styles.footlight} />
            <span class={styles.footlight} />
          </div>
        </div>
        <div
          class={[styles.curtain, styles.curtainLeft, { [styles.curtainOpen]: props.curtainOpen }]}
          aria-hidden="true"
        />
        <div
          class={[styles.curtain, styles.curtainRight, { [styles.curtainOpen]: props.curtainOpen }]}
          aria-hidden="true"
        />
      </div>
      <div class={styles.awning} aria-hidden="true" />
      <HelperAvatar
        placement="corner-framed"
        src={puppetImageByName("barnaby")}
        label="Hear Barnaby again"
        testId="barnaby-host"
        visible={showBarnabyBox()}
        speaking={props.activeSpeaker === "barnaby"}
        onTap={() => props.onTapBarnaby()}
      />
    </div>
  );
}

function slotLeft(slot: number): string {
  return `${SLOT_X[Math.max(0, Math.min(3, slot))]}%`;
}

function particleStyle(spec: ParticleSpec): JSX.CSSProperties {
  return {
    left: spec.left,
    top: spec.top,
    "animation-delay": spec.delay,
    "animation-duration": spec.dur,
  };
}

function atmosphereTintClass(atmosphere: Atmosphere): string {
  if (atmosphere === "raindrops") return styles.atmoRaindrops;
  if (atmosphere === "fireflies") return styles.atmoFireflies;
  if (atmosphere === "stars") return styles.atmoStars;
  if (atmosphere === "petals") return styles.atmoPetals;
  return styles.atmoSunbeams;
}

function propAriaLabel(propId: string): string {
  const friendly = propId.replace(/^prop_/, "").replace(/_/g, " ");
  return `Tap ${friendly}`;
}
