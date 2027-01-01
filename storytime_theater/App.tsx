import { Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { AmbientCanvas } from "./components/AmbientCanvas";
import { StoryAssetBaseContext } from "./components/AssetBaseContext";
import { CinemaStage } from "./components/CinemaStage";
import { HotspotLayer } from "./components/HotspotLayer";
import { ControlStrip, SceneDots, TopChrome } from "./components/PlaybackBar";
import { StoryFinale } from "./components/StoryFinale";
import { StoryRibbon } from "./components/StoryRibbon";
import { StoryShelf } from "./components/StoryShelf";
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

/** Full-bleed Cinema Storybook v3 player showing either the flagship shelf or an active picture book. */
export function TheaterApp(props: TheaterAppProps): JSX.Element {
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_STORY_ASSET_BASE;
  const ctrl = useTheaterController(props);
  return (
    <StoryAssetBaseContext value={assetBase}>
      <div class={styles.root}>
        <Show
          when={ctrl.state()}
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
            <div
              class={styles.playPage}
              style={{ "--ribbon-tint": cur().story.ribbon_tint }}
              data-testid="theater-play"
            >
              <TopChrome
                sceneCount={cur().story.scenes.length}
                sceneIndex={cur().sceneIndex}
                musicEnabled={ctrl.prefs().music}
                soundEnabled={ctrl.prefs().sound}
                showCaptions={cur().showCaptions}
                onExit={ctrl.goToShelf}
                onSeek={ctrl.seekScene}
                onToggleMusic={ctrl.toggleMusic}
                onToggleSound={ctrl.toggleSound}
                onToggleCaptions={ctrl.toggleCaptionVisibility}
              />
              <Show when={ctrl.currentScene()}>
                {(scene) => (
                  <>
                    <div class={styles.stageArea} data-testid="stage-area">
                      <CinemaStage
                        storyId={cur().story.id}
                        scene={scene()}
                        paused={cur().phase === "paused"}
                      />
                      <AmbientCanvas
                        atmosphere={scene().atmosphere}
                        paused={cur().phase === "paused"}
                        onBindBurst={ctrl.bindBurst}
                      />
                      <Show when={cur().phase !== "finale"}>
                        <HotspotLayer
                          sceneId={scene().id}
                          hotspots={scene().hotspots}
                          discoveredIds={cur().discoveredHotspots[scene().id] ?? []}
                          onTapHotspot={ctrl.tapHotspot}
                        />
                      </Show>
                    </div>
                    <Show when={cur().phase !== "finale"}>
                      <div class={styles.bottomDock} data-testid="bottom-dock">
                        <SceneDots
                          sceneCount={cur().story.scenes.length}
                          sceneIndex={cur().sceneIndex}
                          onSeek={ctrl.seekScene}
                          class={styles.mobileDots}
                        />
                        <Show when={cur().showCaptions}>
                          <StoryRibbon
                            scene={scene()}
                            activePhraseIdx={ctrl.activePhraseIdx()}
                            wordLang={ctrl.prefs().wordLang}
                            onTapWordSparkle={ctrl.tapWordSparkle}
                          />
                        </Show>
                        <ControlStrip
                          playing={cur().phase === "playing"}
                          autoAdvance={cur().autoAdvance}
                          canPrev={cur().sceneIndex > 0}
                          isLastScene={cur().sceneIndex >= cur().story.scenes.length - 1}
                          countdownActive={ctrl.countdownActive()}
                          onPrev={ctrl.prev}
                          onReplay={ctrl.replayScene}
                          onTogglePlay={ctrl.togglePlay}
                          onToggleAuto={ctrl.toggleAuto}
                          onNext={ctrl.next}
                        />
                      </div>
                    </Show>
                  </>
                )}
              </Show>
              <Show when={cur().phase === "finale"}>
                <StoryFinale
                  title={cur().story.title}
                  finaleLine={cur().story.finale_line}
                  foundCount={ctrl.foundCount()}
                  totalCount={ctrl.totalCount()}
                  hasNextStory={ctrl.nextStoryTarget() !== null}
                  onReplay={ctrl.replayStory}
                  onNextStory={ctrl.openNextStory}
                  onHome={ctrl.goToShelf}
                />
              </Show>
            </div>
          )}
        </Show>
      </div>
    </StoryAssetBaseContext>
  );
}
