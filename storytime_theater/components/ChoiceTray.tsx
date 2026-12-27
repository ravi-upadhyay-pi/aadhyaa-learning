import { For, Show, type Component } from "solid-js";
import { propAssetPath, puppetImageByName } from "../model/engine";
import type { ChoiceDef } from "../model/types";
import { ChoiceBadgeSvg, SpeakerIcon } from "./Icons";

export interface ChoiceTrayProps {
  choices: ChoiceDef[];
  triedIds: string[];
  highlightedId: string | null;
  onPick: (choice: ChoiceDef) => void;
  onHearChoice: (choice: ChoiceDef) => void;
}

export const ChoiceTray: Component<ChoiceTrayProps> = (props) => (
  <div class="th-choice-tray" data-testid="choice-tray" role="group" aria-label="Story choices">
    <For each={props.choices}>
      {(choice) => {
        const isTried = () => props.triedIds.includes(choice.id);
        const isLit = () => props.highlightedId === choice.id;
        return (
          <div
            class={[
              "th-choice-wrap",
              {
                "th-choice-wrap--tried": isTried(),
                "th-choice-wrap--lit": isLit(),
              },
            ]}
          >
            <button
              type="button"
              class="th-choice-card"
              data-testid={`choice-${choice.id}`}
              aria-label={choice.spoken}
              onClick={() => props.onPick(choice)}
            >
              <div class="th-choice-art">
                <Show when={choice.art.puppet}>
                  {(puppet) => (
                    <img
                      class="th-choice-puppet"
                      src={puppetImageByName(puppet())}
                      alt=""
                      draggable={false}
                    />
                  )}
                </Show>
                <Show when={choice.art.prop}>
                  {(prop) => (
                    <img
                      class={["th-choice-prop", { "th-choice-prop--solo": !choice.art.puppet }]}
                      src={propAssetPath(prop())}
                      alt=""
                      draggable={false}
                    />
                  )}
                </Show>
                <Show when={choice.art.badge}>
                  {(badge) => (
                    <div class="th-choice-badge">
                      <ChoiceBadgeSvg name={badge()} />
                    </div>
                  )}
                </Show>
              </div>
            </button>
            <button
              type="button"
              class="th-choice-ear"
              aria-label={`Hear choice: ${choice.spoken}`}
              onClick={(event) => {
                event.stopPropagation();
                props.onHearChoice(choice);
              }}
            >
              <SpeakerIcon />
            </button>
          </div>
        );
      }}
    </For>
  </div>
);
