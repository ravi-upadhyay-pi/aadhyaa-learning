import { Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ConfettiBurst, HelperAvatar, StageHud } from "@aadhyaa/ui";
import { BoardRouter } from "./boards/BoardRouter";
import { CoveAssetBaseContext } from "./components/AssetBaseContext";
import { HomeMenu } from "./components/HomeMenu";
import { ParentModal } from "./components/ParentModal";
import { useCoveController, type LetterCoveAppProps } from "./controller/useCoveController";
import { DEFAULT_COVE_ASSET_BASE, coveAsset } from "./shared/assets";
import styles from "./App.module.css";

export type { LetterCoveAppProps } from "./controller/useCoveController";

/** Top-level Letter Cove shell switching between the Home activity picker and full-bleed worlds. */
export function LetterCoveApp(props: LetterCoveAppProps): JSX.Element {
  // Resolved once on mount since asset URLs are fixed per deployment.
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_COVE_ASSET_BASE;
  const ctrl = useCoveController(props);
  return (
    <CoveAssetBaseContext value={assetBase}>
      <div class={styles.root}>
        <Show
          when={ctrl.session()}
          fallback={
            // When hosted inside the unified shell, exiting returns directly to the root Home screen.
            props.onExitActivity ? null : (
              <>
                <HomeMenu
                  soundEnabled={!ctrl.switches().muted}
                  onSelectActivity={ctrl.openActivity}
                  onToggleSound={ctrl.toggleMasterSound}
                  onOpenSettings={ctrl.openSettings}
                  onTapBarnaby={ctrl.tapHomeBarnaby}
                />
                <Show when={ctrl.showSettings()}>
                  <ParentModal
                    progress={ctrl.progress()}
                    switches={ctrl.switches()}
                    onUpdateSettings={ctrl.patchSettings}
                    onToggleSwitch={ctrl.toggleChannel}
                    onResetProgress={ctrl.resetAllProgress}
                    onClose={ctrl.closeSettings}
                  />
                </Show>
              </>
            )
          }
        >
          {(current) => (
            <div class={styles.stage} data-world={ctrl.activeMeta()!.world} data-testid="cove-play">
              <img class={styles.backdrop} src={ctrl.worldAssets()!.bg} alt="" draggable={false} />
              <div class={styles.scrim} aria-hidden="true" />
              {/* Reef world layers foreground coral cutouts in front of the backdrop. */}
              <Show when={ctrl.activeMeta()!.world === "reef"}>
                <img
                  class={styles.coralLeft}
                  src={coveAsset("img/stage_reef/fg_coral_left.webp", assetBase)}
                  alt=""
                  draggable={false}
                />
                <img
                  class={styles.coralRight}
                  src={coveAsset("img/stage_reef/fg_coral_right.webp", assetBase)}
                  alt=""
                  draggable={false}
                />
              </Show>
              <StageHud
                homeLabel={props.onExitActivity ? "Back to Home" : "Back to games"}
                homeTestId="cove-home-btn"
                replayTestId="cove-replay-btn"
                onHome={ctrl.goHome}
                onReplay={ctrl.replay}
              />
              <main class={styles.boardHost}>
                <BoardRouter
                  round={current().round}
                  misses={current().misses}
                  usedHelp={current().usedHelp}
                  reading={ctrl.readingCallbacks}
                  math={ctrl.mathCallbacks}
                />
              </main>
              <HelperAvatar
                src={ctrl.worldAssets()!.hero}
                label={`Tap ${ctrl.activeMeta()!.helpCharacter} for help`}
                testId="barnaby-helper"
                hopSeq={ctrl.hopSeq()}
                onTap={ctrl.tapBarnabyHelp}
              />
              <ConfettiBurst active={ctrl.celebrating()} shape="squares" />
            </div>
          )}
        </Show>
      </div>
    </CoveAssetBaseContext>
  );
}
