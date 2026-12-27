import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceBadgeSvg, ChoiceTile, IconButton, SpeakerIcon, type ChoiceState } from "@aadhyaa/ui";
import { propAssetPath, puppetImageByName } from "../model/engine";
import type { ChoiceDef } from "../model/types";
import styles from "./ChoiceTray.module.css";

export interface ChoiceTrayProps {
  choices: ChoiceDef[];
  triedIds: string[];
  highlightedId: string | null;
  onPick: (choice: ChoiceDef) => void;
  onHearChoice: (choice: ChoiceDef) => void;
}

export function ChoiceTray(props: ChoiceTrayProps): JSX.Element {
  return (
    <div class={styles.tray} data-testid="choice-tray" role="group" aria-label="Story choices">
      <For each={props.choices}>
        {(choice) => {
          const isTried = () => props.triedIds.includes(choice.id);
          const isLit = () => props.highlightedId === choice.id;
          const tileState = (): ChoiceState => (isLit() ? "hint" : "idle");
          const cardClass = () => (isTried() && !isLit() ? `${styles.card} ${styles.tried}` : styles.card);
          return (
            <div class={[styles.wrap, { [styles.lit]: isLit() }]}>
              <ChoiceTile
                variant="card"
                state={tileState()}
                class={cardClass()}
                testId={`choice-${choice.id}`}
                aria-label={choice.spoken}
                onSelect={() => props.onPick(choice)}
              >
                <div class={styles.art}>
                  <Show when={choice.art.puppet}>
                    {(puppet) => (
                      <img
                        class={styles.puppet}
                        src={puppetImageByName(puppet())}
                        alt=""
                        draggable={false}
                      />
                    )}
                  </Show>
                  <Show when={choice.art.prop}>
                    {(prop) => (
                      <img
                        class={[styles.prop, { [styles.propSolo]: !choice.art.puppet }]}
                        src={propAssetPath(prop())}
                        alt=""
                        draggable={false}
                      />
                    )}
                  </Show>
                  <Show when={choice.art.badge}>
                    {(badge) => (
                      <div class={styles.badge}>
                        <ChoiceBadgeSvg name={badge()} />
                      </div>
                    )}
                  </Show>
                </div>
              </ChoiceTile>
              <IconButton
                size="sm"
                class={styles.ear}
                aria-label={`Hear choice: ${choice.spoken}`}
                onClick={(event) => {
                  event.stopPropagation();
                  props.onHearChoice(choice);
                }}
              >
                <SpeakerIcon />
              </IconButton>
            </div>
          );
        }}
      </For>
    </div>
  );
}
