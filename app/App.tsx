import { Match, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import { LetterCoveApp, ParentModal } from "@aadhyaa/letter_cove_ui";
import { TheaterApp } from "@aadhyaa/storytime_ui";
import { AppProvider, useApp, type AppProviderProps } from "./AppContext";
import { HomeScreen } from "./HomeScreen";

export type AppProps = Omit<AppProviderProps, "children">;

/** Switches between the unified Home grid, Storytime Theater player, and Letter Cove activities. */
function AppShell(): JSX.Element {
  const ctx = useApp();
  const storyRoute = () => {
    const cur = ctx.route();
    return cur.view === "story" ? cur : null;
  };
  const activityRoute = () => {
    const cur = ctx.route();
    return cur.view === "activity" ? cur : null;
  };
  const earnedStoryStars = (): number => Object.values(ctx.storyStars()).filter(Boolean).length;
  const totalStories = (): number => ctx.catalog()?.stories.length ?? 4;
  return (
    <Switch
      fallback={
        <>
          <HomeScreen />
          <Show when={ctx.showSettings()}>
            <ParentModal
              progress={ctx.coveProgress()}
              switches={ctx.switches()}
              storyStarsCount={earnedStoryStars()}
              totalTheaterStories={totalStories()}
              wordLang={ctx.wordLang()}
              onSelectWordLang={ctx.setWordLang}
              onUpdateSettings={ctx.patchCoveSettings}
              onToggleSwitch={ctx.toggleChannel}
              onResetProgress={ctx.resetAllProgress}
              onClose={ctx.closeSettings}
            />
          </Show>
        </>
      }
    >
      <Match when={storyRoute()}>
        {(cur) => (
          <TheaterApp
            catalog={ctx.catalog}
            initialStory={ctx.initialStoryFor(cur().storyId)}
            storyId={cur().storyId}
            audio={ctx.theaterAudio}
            timing={ctx.timing}
            assetBase={ctx.storyAssetBase}
            soundEnabled={() => !ctx.switches().muted && ctx.switches().voice}
            musicEnabled={() => !ctx.switches().muted && ctx.switches().music}
            wordLang={ctx.wordLang}
            stars={ctx.storyStars}
            onEarnStar={ctx.earnStoryStar}
            onToggleSound={ctx.toggleMasterSound}
            onToggleMusic={() => ctx.toggleChannel("music")}
            onCycleWordLang={ctx.cycleWordLang}
            onSelectStory={ctx.openStory}
            onExitStory={ctx.goHome}
          />
        )}
      </Match>
      <Match when={activityRoute()}>
        {(cur) => (
          <LetterCoveApp
            initialActivity={cur().activityId}
            sound={ctx.coveSound}
            seed={ctx.seed}
            assetBase={ctx.coveAssetBase}
            progress={ctx.coveProgress}
            onProgressChange={ctx.setCoveProgress}
            onExitActivity={ctx.goHome}
          />
        )}
      </Match>
    </Switch>
  );
}

/** Unified root Aadhyaa's World application hosting Stories, Reading, and Math on one Home screen. */
export function App(props: AppProps = {}): JSX.Element {
  return (
    <AppProvider {...props}>
      <AppShell />
    </AppProvider>
  );
}
