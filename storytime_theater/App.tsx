import { Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { IconButton, NextIcon, StageHud } from "@aadhyaa/ui";
import { ChoiceDock } from "./components/ChoiceDock";
import { CurtainCall } from "./components/CurtainCall";
import { RewindCrank } from "./components/RewindCrank";
import { Stage } from "./components/Stage";
import { StoryShelf } from "./components/StoryShelf";
import { StoryAssetBaseContext } from "./components/stage/AssetBaseContext";
import {
  useTheaterController,
  type SpeechRequest,
  type TheaterAppProps,
  type TheaterAudioPort,
  type TheaterTiming,
} from "./controller/useTheaterController";
import { DEFAULT_STORY_ASSET_BASE } from "./model/engine";
import styles from "./App.module.css";

export type { SpeechRequest, TheaterAppProps, TheaterAudioPort, TheaterTiming };

/** Interactive Living Storyboard v2 player showing either the Story Shelf or the full-screen stage. */
export function TheaterApp(props: TheaterAppProps): JSX.Element {
  // Resolved once on mount since asset URLs stay fixed per deployment.
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_STORY_ASSET_BASE;
  const ctrl = useTheaterController(props);
  return (
    <StoryAssetBaseContext value={assetBase}>
      <div class={styles.root}>
        <Show
          when={ctrl.session()}
          fallback={
            props.onExitStory ? (
              <div class={styles.playPage} data-testid="theater-loading" />
            ) : (
              <StoryShelf
                stories={ctrl.catalog()?.stories ?? []}
                stars={ctrl.prefs().stars}
                sound={ctrl.prefs().sound}
                wordLang={ctrl.prefs().wordLang}
                onPickStory={(story) => void ctrl.openStory(story)}
                onToggleSound={ctrl.toggleSound}
                onCycleWordLang={ctrl.cycleWordLang}
                onTapBarnaby={ctrl.tapShelfBarnaby}
              />
            )
          }
        >
          {(cur) => (
            <div class={styles.playPage} data-testid="theater-play">
              <StageHud
                overlay
                homeLabel={props.onExitStory ? "Back to Home" : "Back to Story Shelf"}
                homeTestId="home-btn"
                replayTestId="replay-voice-btn"
                onHome={ctrl.goToShelf}
                onReplay={ctrl.replayVoice}
                center={
                  <div class={styles.progressTrack} aria-hidden="true">
                    <div
                      class={styles.progressFill}
                      style={{ width: `${ctrl.progressPercent()}%` }}
                    />
                  </div>
                }
              />
              <div class={styles.stageWrap}>
                <Stage
                  backdrop={cur().backdrop}
                  atmosphere={cur().atmosphere}
                  timeOfDay={cur().timeOfDay}
                  clouds={cur().clouds}
                  puppets={cur().puppets}
                  propsList={cur().props}
                  activeSpeaker={cur().activeSpeaker}
                  phase={cur().phase}
                  wordPop={cur().wordPop}
                  wordLang={ctrl.prefs().wordLang}
                  onTapPuppet={ctrl.tapPuppet}
                  onTapProp={ctrl.tapProp}
                  onTapBarnaby={ctrl.replayVoice}
                  onTapWordPop={ctrl.tapWordPop}
                />
                <Show when={ctrl.currentPause()}>
                  {(pause) => (
                    <ChoiceDock
                      choices={pause().choices}
                      triedIds={cur().triedByPause[cur().nodeId] ?? []}
                      highlightedId={ctrl.highlightedChoice()}
                      onPick={ctrl.pickChoice}
                      onHearChoice={ctrl.hearChoice}
                    />
                  )}
                </Show>
                <Show when={cur().phase === "rewind"}>
                  <RewindCrank
                    onSpinStart={ctrl.spinStart}
                    onSpinDone={ctrl.completeRewind}
                  />
                </Show>
                <Show when={cur().phase === "curtain_call"}>
                  <CurtainCall onReplay={ctrl.replayStory} onShelf={ctrl.goToShelf} />
                </Show>
                <Show when={ctrl.showNextArrow()}>
                  <IconButton
                    class={styles.nextBtn}
                    size="lg"
                    tone="gold"
                    pulse
                    testId="next-btn"
                    aria-label="Next part of story"
                    onClick={ctrl.next}
                  >
                    <NextIcon />
                  </IconButton>
                </Show>
              </div>
            </div>
          )}
        </Show>
      </div>
    </StoryAssetBaseContext>
  );
}
