import { Show, createMemo, createSignal, onSettled, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { AmbientCanvas } from "./components/AmbientCanvas";
import { StoryAssetBaseContext } from "./components/AssetBaseContext";
import { ChoiceOverlay } from "./components/ChoiceOverlay";
import { CinemaStage } from "./components/CinemaStage";
import { HotspotLayer } from "./components/HotspotLayer";
import { ControlStrip, SceneProgressBar, TopChrome } from "./components/PlaybackBar";
import { StoryFinale } from "./components/StoryFinale";
import { StoryShelf } from "./components/StoryShelf";
import { WordPopLayer } from "./components/WordPopLayer";
import {
  useTheaterController,
  type SpeechRequest,
  type TheaterAppProps,
  type TheaterAudioPort,
  type TheaterTiming,
} from "./controller/useTheaterController";
import { DEFAULT_STORY_ASSET_BASE, responsiveImageRel, storyAsset } from "./model/engine";
import styles from "./App.module.css";

export type { SpeechRequest, TheaterAppProps, TheaterAudioPort, TheaterTiming };

const COMPACT_QUERY = "(max-width: 720px)";

/** Full-bleed Storytime Theater v4 player with layered animations, synced word pop-ins, and zero subtitles. */
export function TheaterApp(props: TheaterAppProps): JSX.Element {
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_STORY_ASSET_BASE;
  const ctrl = useTheaterController(props);
  const compact = useMediaQuery(COMPACT_QUERY);
  const choiceIndices = createMemo((): number[] => {
    const cur = ctrl.state();
    if (!cur) return [];
    const out: number[] = [];
    cur.story.scenes.forEach((scene, idx) => {
      if (scene.choices && scene.choices.length > 0) out.push(idx);
    });
    return out;
  });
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
              <Show when={cur().phase !== "finale"}>
                <TopChrome
                  sceneCount={cur().story.scenes.length}
                  sceneIndex={cur().sceneIndex}
                  choiceIndices={choiceIndices()}
                  compact={compact()}
                  musicEnabled={ctrl.prefs().music}
                  soundEnabled={ctrl.prefs().sound}
                  wordMode={ctrl.wordMode()}
                  onExit={ctrl.goToShelf}
                  onSeek={ctrl.seekScene}
                  onToggleMusic={ctrl.toggleMusic}
                  onToggleSound={ctrl.toggleSound}
                  onSelectWordMode={ctrl.setWordMode}
                  onCycleWordMode={ctrl.cycleWordMode}
                />
              </Show>
              <Show when={ctrl.currentScene()}>
                {(scene) => (
                  <>
                    <img
                      class={styles.portraitBackdrop}
                      src={storyAsset(responsiveImageRel(scene().bg, 800), assetBase)}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                    />
                    <div
                      class={[styles.stageArea, { [styles.stageAreaFinale]: cur().phase === "finale" }]}
                      data-testid="stage-area"
                    >
                      <CinemaStage
                        storyId={cur().story.id}
                        scene={scene()}
                        paused={cur().phase === "paused"}
                        playbackMs={ctrl.playbackMs()}
                        replaySeq={ctrl.replaySeq()}
                      />
                      <AmbientCanvas
                        sceneId={scene().id}
                        atmosphere={scene().atmosphere}
                        paused={cur().phase === "paused"}
                        onBindBurst={ctrl.bindBurst}
                      />
                      <Show when={cur().phase !== "finale" && cur().phase !== "choice"}>
                        <HotspotLayer
                          sceneId={scene().id}
                          hotspots={scene().hotspots}
                          discoveredIds={cur().discoveredHotspots[scene().id] ?? []}
                          focalX={scene().camera.focalX}
                          focalY={scene().camera.focalY}
                          onTapHotspot={ctrl.tapHotspot}
                        />
                      </Show>
                      <Show when={cur().phase === "choice" && scene().choices?.length}>
                        <ChoiceOverlay
                          prompt={scene().choice_prompt ?? "What should we do?"}
                          choices={scene().choices!}
                          onPick={ctrl.pickChoice}
                        />
                      </Show>
                    </div>
                    <Show when={cur().phase !== "finale" && cur().phase !== "choice"}>
                      <WordPopLayer
                        scene={scene()}
                        cue={ctrl.activeWord()}
                        playbackMs={ctrl.playbackMs()}
                        onTap={ctrl.tapWordPop}
                      />
                    </Show>
                    <Show when={cur().phase !== "finale"}>
                      <div class={styles.bottomDock} data-testid="bottom-dock">
                        <Show when={compact()}>
                          <SceneProgressBar
                            sceneCount={cur().story.scenes.length}
                            sceneIndex={cur().sceneIndex}
                            choiceIndices={choiceIndices()}
                            onSeek={ctrl.seekScene}
                            class={styles.mobileProgress}
                          />
                        </Show>
                        <ControlStrip
                          playing={cur().phase === "playing"}
                          autoAdvance={cur().autoAdvance}
                          canPrev={cur().sceneIndex > 0 || cur().history.length > 0}
                          isLastScene={cur().sceneIndex >= cur().story.scenes.length - 1 && !scene().next_scene_id}
                          countdownActive={ctrl.countdownActive()}
                          countdownMs={ctrl.countdownMs()}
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

function useMediaQuery(query: string): () => boolean {
  const initial = (): boolean =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(query).matches
      : false;
  const [matches, setMatches] = createSignal(initial());
  onSettled(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const onChange = (event: MediaQueryListEvent): void => { setMatches(event.matches); };
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  });
  return matches;
}
