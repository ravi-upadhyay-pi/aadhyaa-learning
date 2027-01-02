import { For, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, PictureCard, SpeakerIcon, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { describeStoryScenePrompt } from "../engine/narrator";
import type { StoryRound } from "../engine/types";
import { scenePicture } from "../shared/pictures";
import { lettersOnly } from "../shared/words";
import layout from "./BoardLayout.module.css";
import styles from "./StoryBoard.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

interface IndexedStoryWord {
  raw: string;
  clean: string;
  flatIndex: number;
}

/** Story Spotter board: warm single-sheet parchment word spotter followed by full-bleed scene picker. */
export function StoryBoard(props: BoardProps<StoryRound, ReadingBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const storyLines = createMemo(() => props.round.lines);
  const indexedLines = createMemo<IndexedStoryWord[][]>(() => buildIndexedLines(storyLines()));
  const isWordComplete = (targetWord: string): boolean => {
    const flat = indexedLines().flat();
    const matching = flat.filter((item) => item.clean === targetWord && props.round.targetPositions.includes(item.flatIndex));
    return matching.length > 0 && matching.every((item) => props.round.spottedPositions.includes(item.flatIndex));
  };
  return (
    <div class={layout.board} data-testid="board-story">
      <Show
        when={props.round.step === "spot"}
        fallback={
          <div class={styles.sceneStage} data-testid="story-scene-stage">
            <button
              type="button"
              class={styles.sceneBanner}
              data-testid="story-scene-banner"
              aria-label={`Hear story: ${props.round.title} — Which picture matches?`}
              onClick={() => props.cb.onSpeakText(describeStoryScenePrompt(props.round.title, props.round.lines))}
            >
              <SpeakerIcon />
              <span>{props.round.title} — Which picture matches?</span>
            </button>
            <div class={styles.sceneGrid} role="group" aria-label="Story scenes">
              <For each={props.round.scenes}>
                {(scene, idx) => (
                  <ChoiceTile
                    variant="card"
                    class={styles.sceneChoice}
                    state={resolveChoiceState({
                      isTarget: idx() === props.round.correctScene,
                      isWrong: props.round.wrongScenes.includes(idx()),
                      solved: props.round.solved,
                      misses: props.misses,
                    })}
                    correct={idx() === props.round.correctScene}
                    disabled={props.round.solved}
                    testId={`story-scene-${idx()}`}
                    aria-label={scene.label}
                    onSelect={() => props.cb.onAnswer(idx())}
                  >
                    <PictureCard src={scenePicture(scene.picture, assetBase)} alt={scene.label} fit="cover" />
                  </ChoiceTile>
                )}
              </For>
            </div>
          </div>
        }
      >
        <section class={styles.parchment} data-testid="story-parchment" aria-label={props.round.title}>
          <header class={styles.parchmentHead}>
            <h2 class={styles.storyTitle}>{props.round.title}</h2>
            <div class={styles.targetBar} data-testid="story-targets" role="group" aria-label="Target sight words">
              <span class={styles.targetLabel}>Tap every:</span>
              <For each={props.round.targetWords}>
                {(word) => (
                  <button
                    type="button"
                    class={styles.targetChip}
                    data-spotted={isWordComplete(word) ? "true" : undefined}
                    data-testid={`story-target-${word}`}
                    aria-label={`Hear target word ${word}`}
                    onClick={() => props.cb.onSpeakText(word)}
                  >
                    {word}
                  </button>
                )}
              </For>
            </div>
          </header>
          <div class={styles.lines} role="group" aria-label="Story words">
            <For each={indexedLines()}>
              {(line, lineIdx) => (
                <div class={styles.line}>
                  <button
                    type="button"
                    class={styles.lineReadBtn}
                    data-testid={`story-line-play-${lineIdx()}`}
                    aria-label={`Hear line ${lineIdx() + 1}`}
                    onClick={() => props.cb.onSpeakText(line.map((item) => item.raw).join(" "))}
                  >
                    <SpeakerIcon />
                  </button>
                  <For each={line}>
                    {(item) => {
                      const isTarget = () => props.round.targetPositions.includes(item.flatIndex);
                      const isSpotted = () => props.round.spottedPositions.includes(item.flatIndex);
                      const showHint = () =>
                        isTarget() && !isSpotted() && (props.round.nonTargetTaps >= 4 || Boolean(props.usedHelp));
                      return (
                        <button
                          type="button"
                          class={[styles.wordBtn, { [styles.wordHint]: showHint() }]}
                          data-target={isTarget() ? "true" : undefined}
                          data-spotted={isSpotted() ? "true" : undefined}
                          data-hint={showHint() ? "true" : undefined}
                          data-testid={`story-word-${item.flatIndex}`}
                          onClick={() => props.cb.onAnswer(item.flatIndex)}
                        >
                          {item.raw}
                        </button>
                      );
                    }}
                  </For>
                </div>
              )}
            </For>
          </div>
        </section>
      </Show>
    </div>
  );
}

/** Assigns flat word indices across lines so word clicks match `targetPositions`. */
function buildIndexedLines(lines: readonly string[][]): IndexedStoryWord[][] {
  let cursor = 0;
  return lines.map((line) =>
    line.map((raw) => {
      const item: IndexedStoryWord = { raw, clean: lettersOnly(raw), flatIndex: cursor };
      cursor++;
      return item;
    }),
  );
}
