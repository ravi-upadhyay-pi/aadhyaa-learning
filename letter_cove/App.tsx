import { Repeat, Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ConfettiBurst, HelperAvatar, StageHud } from "@aadhyaa/ui";
import { BoardRouter } from "./boards/BoardRouter";
import { CoveAssetBaseContext } from "./components/AssetBaseContext";
import { HomeMenu } from "./components/HomeMenu";
import { ParentModal } from "./components/ParentModal";
import { useCoveController, type LetterCoveAppProps } from "./controller/useCoveController";
import { activeTier, hasPromotionAccuracy, promotionStreakTarget } from "./engine/adaptive";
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
                  progress={ctrl.progress()}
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
          {(current) => {
            const tier = () => activeTier(ctrl.progress(), current().activity);
            const mastery = () => ctrl.progress().activities[current().activity];
            const isLocked = () => mastery().tierOverride !== null || ctrl.progress().tierOverride !== null;
            const streakTarget = () => promotionStreakTarget(tier());
            const filledDots = () => {
              const cap = hasPromotionAccuracy(mastery().recentClean) ? streakTarget() : streakTarget() - 1;
              return Math.min(mastery().cleanStreak, cap);
            };
            return (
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
                  center={
                    <div
                      class={styles.levelPill}
                      data-level={tier()}
                      data-locked={isLocked() ? "true" : undefined}
                      data-testid="hud-level-pill"
                      aria-label={isLocked() ? `Level ${tier()}, locked` : `Level ${tier()}`}
                    >
                      <span class={styles.levelText}>Lv {tier()}</span>
                      <Show
                        when={!isLocked()}
                        fallback={
                          <svg
                            class={styles.lockIcon}
                            viewBox="0 0 16 16"
                            aria-hidden="true"
                            data-testid="hud-lock-indicator"
                          >
                            <path
                              d="M5 7V5a3 3 0 0 1 6 0v2h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1Zm2 0h2V5a1 1 0 0 0-2 0v2Z"
                              fill="currentColor"
                            />
                          </svg>
                        }
                      >
                        <Show
                          when={tier() < 5}
                          fallback={<span class={styles.masterStar} aria-hidden="true">★</span>}
                        >
                          <div class={styles.streakDots} aria-hidden="true">
                            <Repeat count={streakTarget()}>
                              {(idx) => (
                                <span
                                  class={[
                                    styles.streakDot,
                                    { [styles.streakFilled]: idx < filledDots() },
                                  ]}
                                />
                              )}
                            </Repeat>
                          </div>
                        </Show>
                      </Show>
                    </div>
                  }
                />
                <Show when={ctrl.leveledUpTier()}>
                  {(nextTier) => (
                    <div class={styles.levelToast} role="status" data-testid="level-up-toast">
                      Level {nextTier()}! ★
                    </div>
                  )}
                </Show>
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
                <ConfettiBurst
                  active={ctrl.celebrating()}
                  shape={ctrl.leveledUpTier() !== null ? "stars" : "squares"}
                />
              </div>
            );
          }}
        </Show>
      </div>
    </CoveAssetBaseContext>
  );
}
