import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { TapSparkles } from "@aadhyaa/ui";
import { puppetAssetPath } from "../../model/engine";
import { diffActors, type RenderedActor } from "../../model/stageDiff";
import type { PuppetCue, RestingMotion, TravelGait } from "../../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import { usePersistentEntities } from "./usePersistentEntities";
import styles from "./ActorLayer.module.css";

export interface ActorLayerProps {
  puppets: PuppetCue[];
  activeSpeaker: string;
  bouncedPuppetId: string | null;
  onTap: (puppetId: string) => void;
}

const TRAVEL_CLASS: Record<TravelGait, string> = {
  walk: styles.gaitWalk,
  hop: styles.gaitHop,
  waddle: styles.gaitWaddle,
  swoop: styles.gaitSwoop,
  glide: styles.gaitGlide,
};

const MOTION_CLASS: Record<RestingMotion, string> = {
  idle_breathe: styles.motionIdleBreathe,
  talk_bob: styles.motionTalkBob,
  hop_happy: styles.motionHopHappy,
  tilt_surprised: styles.motionTiltSurprised,
  wobble_uhoh: styles.motionWobbleUhoh,
  droop_sad: styles.motionDroopSad,
  firm_stand: styles.motionFirmStand,
  wave: styles.motionWave,
  peek: styles.motionPeek,
  spin_joy: styles.motionSpinJoy,
};

/** Persistent ID-keyed puppet layer preserving DOM identity across beats for smooth stage movement. */
export function ActorLayer(props: ActorLayerProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const actors = usePersistentEntities(() => props.puppets, diffActors);
  return (
    <div class={styles.layer}>
      <For each={actors.ids()}>
        {(id) => {
          const actor = actors.get(id);
          const isSpeaking = (): boolean => props.activeSpeaker === id;
          const isBounced = (): boolean => props.bouncedPuppetId === id;
          const isAirborne = (): boolean => isActorAirborne(actor(), isBounced());
          const gaitClass = (): string =>
            isBounced()
              ? styles.gaitTapBounce
              : actor().moving
                ? TRAVEL_CLASS[actor().travel]
                : MOTION_CLASS[actor().motion];
          return (
            <button
              type="button"
              class={[styles.actorTrack, { [styles.speaking]: isSpeaking() }]}
              style={{
                left: `${actor().x}%`,
                bottom: `calc(var(--stage-ground-base, 4.5vh) + var(--stage-ground-lift, 0px) + ${actor().y * 0.78}%)`,
                opacity: actor().opacity,
                "z-index": actor().zIndex,
                "--move-ms": `${actor().moveMs}ms`,
                "--actor-scale": String(actor().scale),
              }}
              data-puppet={id}
              data-expr={actor().expr}
              data-bounced={isBounced() ? "true" : undefined}
              data-lifecycle={actor().lifecycle}
              data-moving={actor().moving ? "true" : "false"}
              aria-label={id}
              disabled={actor().lifecycle === "exiting"}
              onClick={() => props.onTap(id)}
            >
              <span
                class={[styles.groundShadow, { [styles.shadowAirborne]: isAirborne() }]}
                aria-hidden="true"
              />
              <div
                class={[styles.actorGait, gaitClass()]}
                data-gait={actor().moving ? actor().travel : actor().motion}
              >
                <div
                  class={[
                    styles.actorFacing,
                    { [styles.facingLeft]: actor().facing === "left" },
                  ]}
                >
                  <img
                    class={styles.actorImg}
                    src={puppetAssetPath({ id, expr: actor().expr }, assetBase)}
                    alt=""
                    draggable={false}
                  />
                </div>
              </div>
              <TapSparkles active={isBounced()} />
            </button>
          );
        }}
      </For>
    </div>
  );
}

function isActorAirborne(actor: RenderedActor, bounced: boolean): boolean {
  if (bounced) return true;
  if (actor.y >= 18) return true;
  if (actor.moving && (actor.travel === "hop" || actor.travel === "swoop")) return true;
  return !actor.moving && (actor.motion === "hop_happy" || actor.motion === "spin_joy");
}
