import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceBadgeSvg, ChoiceTile, IconButton, SpeakerIcon, type ChoiceState } from "@aadhyaa/ui";
import { propAssetPath, puppetImageByName } from "../model/engine";
import type { ChoiceDef } from "../model/types";
import { useStoryAssetBase } from "./stage/AssetBaseContext";
import styles from "./ChoiceDock.module.css";

export interface ChoiceDockProps {
  choices: ChoiceDef[];
  triedIds: string[];
  highlightedId: string | null;
  onPick: (choice: ChoiceDef) => void;
  onHearChoice: (choice: ChoiceDef) => void;
}

/** Interactive choice tray rendered during Pause beats with illustrated preview cards and audio buttons. */
export function ChoiceDock(props: ChoiceDockProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  return (
    <div class={styles.dock} data-testid="choice-tray" role="group" aria-label="Story choices">
      <For each={props.choices}>
        {(choice) => {
          const isTried = (): boolean => props.triedIds.includes(choice.id);
          const isLit = (): boolean => props.highlightedId === choice.id;
          const tileState = (): ChoiceState => (isLit() ? "hint" : "idle");
          const pillClass = (): string =>
            isTried() && !isLit() ? `${styles.pill} ${styles.tried}` : styles.pill;
          return (
            <div class={[styles.wrap, { [styles.lit]: isLit() }]}>
              <ChoiceTile
                variant="card"
                state={tileState()}
                class={pillClass()}
                testId={`choice-${choice.id}`}
                aria-label={choice.spoken}
                onSelect={() => props.onPick(choice)}
              >
                <div class={styles.art}>
                  <Show when={choice.art.puppet}>
                    {(puppet) => (
                      <img
                        class={styles.puppet}
                        src={puppetImageByName(puppet(), assetBase)}
                        alt=""
                        draggable={false}
                      />
                    )}
                  </Show>
                  <Show when={choice.art.prop}>
                    {(prop) => (
                      <img
                        class={[styles.prop, { [styles.propSolo]: !choice.art.puppet }]}
                        src={propAssetPath(prop(), assetBase)}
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
