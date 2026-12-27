import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert } from "@aadhyaa/core";
import { TheaterApp, type SpeechRequest, type TheaterAudioPort } from "@aadhyaa/storytime_ui";

class ControlledBrowserAudio implements TheaterAudioPort {
  private pending: SpeechRequest | null = null;
  autoComplete = false;

  setEnabled(_enabled: boolean): void {}

  loadManifest(): Promise<void> {
    return Promise.resolve();
  }

  stopSpeech(): void {
    this.pending = null;
  }

  speak(req: SpeechRequest): void {
    if (this.autoComplete) {
      req.onDone?.();
      return;
    }
    this.pending = req;
  }

  playFoley(): void {}

  finishSpeaking(): void {
    const active = this.pending;
    this.pending = null;
    active?.onDone?.();
    flush();
  }
}

async function waitFor<T>(fn: () => T | null | undefined, label: string): Promise<T> {
  for (let i = 0; i < 80; i++) {
    const val = fn();
    if (val) return val;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function clickAndFlush(element: Element): void {
  fireEvent.click(element);
  flush();
}

async function run(): Promise<void> {
  const audio = new ControlledBrowserAudio();
  const { container } = render(() => (
    <TheaterApp audio={audio} assetBase="." timing={{ autoAdvanceMs: 30, mutedBeatDwellMs: 30 }} />
  ));
  try {
    // Verify all 8 story cards load on the shelf
    const miloCard = await waitFor(
      () => screen.queryByTestId("story-card-milo_tiger"),
      "milo_tiger story card",
    );
    const allCards = container.querySelectorAll('[data-testid^="story-card-"]');
    assert(allCards.length === 8, `expected 8 story cards, got ${allCards.length}`);

    // Open Milo & the Lantern on Tiger Hill: Next button stays hidden while speaking
    clickAndFlush(miloCard);
    const skyLayer = await waitFor(() => screen.queryByTestId("sky-layer"), "sky layer");
    assert(
      skyLayer.getAttribute("data-time-of-day") === "morning",
      `expected morning sky on beat 1, got ${skyLayer.getAttribute("data-time-of-day")}`,
    );
    assert(
      screen.queryByTestId("next-btn") === null,
      "next button must be hidden while beat 1 is speaking",
    );
    assert(
      container.querySelectorAll('[class*="stick"]').length === 0,
      "expected zero popsicle stick elements on full-screen stage",
    );

    // Finish beat 1 speech -> Next button appears with full toddler tap target
    audio.finishSpeaking();
    const nextBtn = await waitFor(() => screen.queryByTestId("next-btn"), "beat 1 next button");
    assert(nextBtn.getBoundingClientRect().width >= 48, "next button below toddler tap target");

    // Verify dynamic sunbeams atmosphere and Milo WebP decoding
    const atmosphere = screen.getByTestId("atmosphere-layer");
    assert(
      atmosphere.getAttribute("data-atmosphere") === "sunbeams",
      `expected sunbeams atmosphere, got ${atmosphere.getAttribute("data-atmosphere")}`,
    );
    const miloBefore = await waitFor(
      () => container.querySelector('[data-puppet="milo"]') as HTMLButtonElement | null,
      "milo actor element",
    );
    const miloImg = miloBefore.querySelector("img") as HTMLImageElement;
    await waitFor(
      () => (miloImg.complete && miloImg.naturalWidth > 0 ? true : null),
      "milo WebP decode",
    );

    // Verify tappable prop button reacts with bounce state
    const melonProp = await waitFor(
      () => container.querySelector('[data-prop="prop_melon_basket"]') as HTMLButtonElement | null,
      "melon basket prop button",
    );
    assert(melonProp.tagName === "BUTTON", `expected prop <button>, got <${melonProp.tagName}>`);
    clickAndFlush(melonProp);
    assert(melonProp.getAttribute("data-bounced") === "true", "expected tapped prop to bounce");

    // Switch audio to instant completion for full playthrough verification
    audio.autoComplete = true;

    // Advance open -> s1_melon_watch: Milo stays mounted (exact same DOM node) and moves to 42%
    clickAndFlush(screen.getByTestId("next-btn"));
    const miloAfterBeat2 = container.querySelector('[data-puppet="milo"]') as HTMLButtonElement | null;
    assert(miloBefore === miloAfterBeat2, "milo DOM node must persist across beats without remount");
    assert(
      miloAfterBeat2?.style.left === "42%",
      `expected milo to move to 42%, got ${miloAfterBeat2?.style.left}`,
    );
    assert(
      screen.getByTestId("word-pop").textContent?.includes("MELONS!"),
      "expected MELONS! WordPop in s1_melon_watch",
    );
    const babuOnBeat2 = await waitFor(
      () => container.querySelector('[data-puppet="babu"]') as HTMLButtonElement | null,
      "babu on s1_melon_watch",
    );

    // Advance s1_melon_watch -> s1_bored_prank: departing Babu enters exiting lifecycle before unmount
    clickAndFlush(screen.getByTestId("next-btn"));
    const babuExiting = container.querySelector('[data-puppet="babu"]') as HTMLButtonElement | null;
    assert(babuExiting === babuOnBeat2, "exiting babu must stay mounted while walking off-screen");
    assert(
      babuExiting?.getAttribute("data-lifecycle") === "exiting",
      `expected babu data-lifecycle=exiting, got ${babuExiting?.getAttribute("data-lifecycle")}`,
    );

    // Advance s1_bored_prank -> s2_rain_prank: afternoon raindrops + RAIN! WordPop
    clickAndFlush(screen.getByTestId("next-btn"));
    await waitFor(
      () => (screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "raindrops" ? true : null),
      "raindrops in s2_rain_prank",
    );
    assert(
      screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "afternoon",
      "expected afternoon sky in s2_rain_prank",
    );
    assert(
      screen.getByTestId("word-pop").textContent?.includes("RAIN!"),
      "expected RAIN! WordPop in s2_rain_prank",
    );

    // Advance s2_rain_prank -> p1_predict: compact caption-free ChoiceDock with zero overflow
    clickAndFlush(screen.getByTestId("next-btn"));
    const choiceTray = await waitFor(() => screen.queryByTestId("choice-tray"), "pause 1 choice dock");
    assert(choiceTray.textContent?.trim() === "", "choice dock must stay caption-free");
    const trayRect = choiceTray.getBoundingClientRect();
    assert(
      trayRect.left >= 0 && trayRect.right <= window.innerWidth && trayRect.bottom <= window.innerHeight,
      `choice dock overflows viewport: ${JSON.stringify(trayRect)}`,
    );
    assert(trayRect.height <= 145, `expected compact choice dock, got height ${trayRect.height}`);
    const firstChoice = screen.getByTestId("choice-bouncy_cub") as HTMLButtonElement;
    assert(
      firstChoice.offsetWidth >= 92 && firstChoice.offsetHeight >= 74,
      `choice button below compact toddler target: ${firstChoice.offsetWidth}x${firstChoice.offsetHeight}`,
    );

    // Pick bouncy_cub -> reply auto-advances to s3_branch_cub (sunset + fireflies + Stripes enters to 76%)
    clickAndFlush(firstChoice);
    await waitFor(
      () => (screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "fireflies" ? true : null),
      "fireflies in s3_branch_cub",
    );
    assert(
      screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "sunset",
      "expected sunset sky in s3_branch_cub",
    );
    const stripesBeforeMove = await waitFor(
      () => container.querySelector('[data-puppet="stripes"]') as HTMLButtonElement | null,
      "stripes on s3_branch_cub",
    );
    await waitFor(
      () => (stripesBeforeMove.style.left === "76%" ? true : null),
      "stripes enter arrival at 76%",
    );

    // Advance s3_branch_cub -> s3_real_alarm: Stripes moves smoothly to 82% (same DOM node) + TIGER! WordPop
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s3_branch_cub next"));
    const stripesAfterMove = container.querySelector('[data-puppet="stripes"]') as HTMLButtonElement | null;
    assert(stripesBeforeMove === stripesAfterMove, "stripes DOM node must persist when moving across beats");
    assert(
      stripesAfterMove?.style.left === "82%",
      `expected stripes to move smoothly to 82%, got ${stripesAfterMove?.style.left}`,
    );
    assert(
      screen.getByTestId("word-pop").textContent?.includes("TIGER!"),
      "expected TIGER! WordPop in s3_real_alarm",
    );

    // Advance s3_real_alarm -> s4_nobody_believes (twilight sky, Stripes exits) -> s4_lantern_check -> p2_decide
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s3_real_alarm next"));
    assert(
      screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "twilight",
      "expected twilight sky in s4_nobody_believes",
    );
    assert(
      container.querySelector('[data-puppet="stripes"]')?.getAttribute("data-lifecycle") === "exiting",
      "expected departing stripes to enter exiting lifecycle",
    );
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s4_nobody_believes next"));
    await waitFor(
      () => container.querySelector('[data-prop="prop_lantern"]'),
      "lantern prop in s4_lantern_check",
    );
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s4_lantern_check next"));

    // Pick purple_hippo_fib -> tricky 2-beat uh-oh auto-advances to RewindCrank -> spin back to p2_decide
    clickAndFlush(
      await waitFor(() => screen.queryByTestId("choice-purple_hippo_fib"), "p2_decide purple_hippo_fib"),
    );
    const crank = await waitFor(() => screen.queryByTestId("rewind-crank"), "rewind crank");
    clickAndFlush(crank);
    const tellTruth = await waitFor(() => screen.queryByTestId("choice-tell_truth"), "restored p2_decide");

    // Pick wise -> s5_brave_truth (TRUTH!) -> s5_trust_hug -> s6_sunrise_feast (sunrise + petals) -> Curtain Call
    clickAndFlush(tellTruth);
    await waitFor(
      () => (screen.queryByTestId("word-pop")?.textContent?.includes("TRUTH!") ? true : null),
      "TRUTH! WordPop in s5_brave_truth",
    );
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s5_brave_truth next"));
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s5_trust_hug next"));
    await waitFor(
      () => (screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "petals" ? true : null),
      "petals in s6_sunrise_feast",
    );
    assert(
      screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "sunrise",
      "expected sunrise sky in s6_sunrise_feast",
    );
    clickAndFlush(await waitFor(() => screen.queryByTestId("next-btn"), "s6_sunrise_feast next"));
    await waitFor(() => screen.queryByTestId("curtain-call"), "curtain call celebration");
  } finally {
    cleanup();
  }
}

await run();
