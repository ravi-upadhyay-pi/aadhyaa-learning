import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HelperAvatar, useTimedValue } from "@aadhyaa/ui";
import { puppetImageByName } from "../model/engine";
import { slotToX } from "../model/stageDiff";
import type {
  Atmosphere,
  CloudMood,
  PropCue,
  PuppetCue,
  TheaterPhase,
  TimeOfDay,
  WordLang,
  WordPopDef,
  WordPopStyle,
} from "../model/types";
import { ActorLayer } from "./stage/ActorLayer";
import { useStoryAssetBase } from "./stage/AssetBaseContext";
import { BackdropLayer } from "./stage/BackdropLayer";
import { PropLayer } from "./stage/PropLayer";
import { SkyCelestialLayer } from "./stage/SkyCelestialLayer";
import { WeatherLayer } from "./stage/WeatherLayer";
import styles from "./Stage.module.css";

export interface StageProps {
  backdrop: string;
  atmosphere: Atmosphere;
  timeOfDay: TimeOfDay;
  clouds: CloudMood;
  puppets: PuppetCue[];
  propsList: PropCue[];
  activeSpeaker: string;
  phase: TheaterPhase;
  wordPop: WordPopDef | null;
  wordLang: WordLang;
  onTapPuppet: (puppetId: string) => void;
  onTapProp: (propId: string) => void;
  onTapBarnaby: () => void;
  onTapWordPop: (pop: WordPopDef) => void;
}

const WORD_STYLE_CLASS: Record<WordPopStyle, string> = {
  burst: styles.wordPopBurst,
  splash: styles.wordPopSplash,
  sparkle: styles.wordPopSparkle,
};

/** Layered full-bleed theater canvas combining sky, weather, backdrop crossfades, persistent props/actors, and word-pops. */
export function Stage(props: StageProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const [bouncedPuppetId, triggerPuppetBounce] = useTimedValue<string>(580);
  const [bouncedPropId, triggerPropBounce] = useTimedValue<string>(580);
  const handlePuppetTap = (id: string): void => {
    triggerPuppetBounce(id);
    props.onTapPuppet(id);
  };
  const handlePropTap = (id: string): void => {
    triggerPropBounce(id);
    props.onTapProp(id);
  };
  const showBarnaby = (): boolean =>
    props.phase === "pause" ||
    props.phase === "reply" ||
    props.phase === "rewind" ||
    props.phase === "curtain_call" ||
    props.activeSpeaker === "barnaby";
  return (
    <div
      class={[styles.stage, { [styles.pauseLift]: props.phase === "pause" }]}
      data-phase={props.phase}
      data-backdrop={props.backdrop}
    >
      <BackdropLayer backdrop={props.backdrop} />
      <SkyCelestialLayer
        backdrop={props.backdrop}
        timeOfDay={props.timeOfDay}
        clouds={props.clouds}
      />
      <WeatherLayer atmosphere={props.atmosphere} />
      <PropLayer
        propsList={props.propsList}
        bouncedPropId={bouncedPropId()}
        onTap={handlePropTap}
      />
      <ActorLayer
        puppets={props.puppets}
        activeSpeaker={props.activeSpeaker}
        bouncedPuppetId={bouncedPuppetId()}
        onTap={handlePuppetTap}
      />
      <Show when={props.wordPop}>
        {(pop) => {
          const primaryText = (): string =>
            props.wordLang === "kn" && pop().kn ? pop().kn! : pop().text;
          const secondaryKn = (): string | null =>
            props.wordLang === "both" && pop().kn ? pop().kn! : null;
          const primaryLang = (): string =>
            props.wordLang === "kn" && pop().kn ? "kn" : "en";
          return (
            <button
              type="button"
              class={[styles.wordPop, WORD_STYLE_CLASS[pop().style]]}
              style={{ left: `${slotToX(pop().slot)}%` }}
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
      <HelperAvatar
        placement="corner-framed"
        src={puppetImageByName("barnaby", assetBase)}
        label="Hear Barnaby again"
        testId="barnaby-host"
        visible={showBarnaby()}
        speaking={props.activeSpeaker === "barnaby"}
        onTap={() => props.onTapBarnaby()}
      />
    </div>
  );
}
