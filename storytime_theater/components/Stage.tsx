import { For, Show, createSignal, type Component } from "solid-js";
import { backdropAssetPath, propAssetPath, puppetAssetPath, puppetImageByName } from "../model/engine";
import type { PropCue, PuppetCue, TheaterPhase, WordLang, WordPopDef } from "../model/types";

const SLOT_X = [18, 39, 61, 82];

export interface StageProps {
  backdrop: string;
  puppets: PuppetCue[];
  propsList: PropCue[];
  activeSpeaker: string;
  curtainOpen: boolean;
  phase: TheaterPhase;
  wordPop: WordPopDef | null;
  wordLang: WordLang;
  beatSeq: number;
  onTapPuppet: (puppetId: string) => void;
  onTapBarnaby: () => void;
  onTapWordPop: (pop: WordPopDef) => void;
}

export const Stage: Component<StageProps> = (props) => {
  const [bouncedId, setBouncedId] = createSignal<string | null>(null);

  const handlePuppetTap = (id: string): void => {
    setBouncedId(id);
    window.setTimeout(() => setBouncedId((cur) => (cur === id ? null : cur)), 560);
    props.onTapPuppet(id);
  };

  const slotLeft = (slot: number): string => `${SLOT_X[Math.max(0, Math.min(3, slot))]}%`;

  const showBarnabyBox = (): boolean =>
    props.phase === "pause" ||
    props.phase === "reply" ||
    props.phase === "rewind" ||
    props.phase === "curtain_call" ||
    props.activeSpeaker === "barnaby";

  return (
    <div class="th-theater-frame" data-phase={props.phase}>
      <div class="th-stage-viewport">
        <img
          class="th-backdrop"
          src={backdropAssetPath(props.backdrop)}
          alt=""
          draggable={false}
        />

        <div class="th-spotlight" aria-hidden="true" />

        <div class="th-props-layer">
          <For each={props.propsList}>
            {(prop) => (
              <div
                class="th-prop-rig"
                style={{ left: slotLeft(prop.slot) }}
                data-prop={prop.id}
              >
                <img
                  class="th-prop-img"
                  src={propAssetPath(prop.id)}
                  alt=""
                  draggable={false}
                />
                <div class="th-stick th-stick--prop" aria-hidden="true" />
              </div>
            )}
          </For>
        </div>

        <div class="th-puppets-layer">
          <For each={props.puppets}>
            {(puppet) => {
              const isSpeaking = () => props.activeSpeaker === puppet.id;
              const isBounced = () => bouncedId() === puppet.id;
              return (
                <button
                  type="button"
                  class="th-puppet-rig"
                  classList={{
                    "th-puppet-rig--upstage": puppet.track === "upstage",
                    "th-puppet-rig--speaking": isSpeaking(),
                    "th-puppet-rig--bounced": isBounced(),
                    [`th-motion--${puppet.motion}`]: true,
                  }}
                  style={{ left: slotLeft(puppet.slot) }}
                  data-puppet={puppet.id}
                  data-expr={puppet.expr ?? "happy"}
                  aria-label={puppet.id}
                  onClick={() => handlePuppetTap(puppet.id)}
                >
                  <div
                    class="th-puppet-body"
                    classList={{ "th-flip-left": puppet.facing === "left" }}
                  >
                    <img
                      class="th-puppet-img"
                      src={puppetAssetPath(puppet)}
                      alt=""
                      draggable={false}
                    />
                  </div>
                  <div class="th-stick" aria-hidden="true" />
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
                class={`th-word-pop th-word-pop--${pop().style}`}
                style={{ left: slotLeft(pop().slot) }}
                data-testid="word-pop"
                lang={primaryLang()}
                onClick={() => props.onTapWordPop(pop())}
              >
                <span class="th-word-pop-main">{primaryText()}</span>
                <Show when={secondaryKn()}>
                  {(kn) => (
                    <span class="th-word-pop-sub" lang="kn">
                      {kn()}
                    </span>
                  )}
                </Show>
              </button>
            );
          }}
        </Show>

        <div class="th-apron" aria-hidden="true">
          <div class="th-footlights">
            <span class="th-footlight" />
            <span class="th-footlight" />
            <span class="th-footlight" />
            <span class="th-footlight" />
            <span class="th-footlight" />
          </div>
        </div>

        <div
          class="th-curtain th-curtain--left"
          classList={{ "th-curtain--open": props.curtainOpen }}
          aria-hidden="true"
        />
        <div
          class="th-curtain th-curtain--right"
          classList={{ "th-curtain--open": props.curtainOpen }}
          aria-hidden="true"
        />
      </div>

      <div class="th-awning" aria-hidden="true" />

      <button
        type="button"
        class="th-barnaby-box"
        classList={{
          "th-barnaby-box--visible": showBarnabyBox(),
          "th-barnaby-box--speaking": props.activeSpeaker === "barnaby",
        }}
        data-testid="barnaby-host"
        aria-label="Hear Barnaby again"
        onClick={() => props.onTapBarnaby()}
      >
        <img
          class="th-barnaby-img"
          src={puppetImageByName("barnaby")}
          alt=""
          draggable={false}
        />
      </button>
    </div>
  );
};
