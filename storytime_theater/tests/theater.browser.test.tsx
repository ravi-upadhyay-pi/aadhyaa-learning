import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { TheaterApp } from "@aadhyaa/storytime_ui";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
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
  const { container } = render(() => <TheaterApp />);
  try {
    // Verify all 8 story cards load on the shelf
    const miloCard = await waitFor(
      () => screen.queryByTestId("story-card-milo_tiger"),
      "milo_tiger story card",
    );
    const allCards = container.querySelectorAll('[data-testid^="story-card-"]');
    assert(allCards.length === 8, `expected 8 story cards, got ${allCards.length}`);

    // Open Milo & the Lantern on Tiger Hill
    clickAndFlush(miloCard);
    const nextBtn = await waitFor(() => screen.queryByTestId("next-btn"), "beat 1 next button");
    assert(nextBtn.getBoundingClientRect().width >= 48, "next button below toddler tap target");

    // Verify dynamic sunbeams atmosphere and Milo WebP decoding
    const atmosphere = screen.getByTestId("atmosphere-layer");
    assert(
      atmosphere.getAttribute("data-atmosphere") === "sunbeams",
      `expected sunbeams atmosphere, got ${atmosphere.getAttribute("data-atmosphere")}`,
    );
    const miloImg = await waitFor(
      () => container.querySelector('[data-puppet="milo"] img') as HTMLImageElement | null,
      "milo puppet image",
    );
    await waitFor(() => (miloImg.complete && miloImg.naturalWidth > 0 ? true : null), "milo WebP decode");

    // Verify tappable prop button reacts with bounce state
    const melonProp = await waitFor(
      () => container.querySelector('[data-prop="prop_melon_basket"]') as HTMLButtonElement | null,
      "melon basket prop button",
    );
    assert(melonProp.tagName === "BUTTON", `expected prop <button>, got <${melonProp.tagName}>`);
    clickAndFlush(melonProp);
    assert(melonProp.getAttribute("data-bounced") === "true", "expected tapped prop to bounce");

    // Advance open -> s1_morning -> s1_prank_idea -> p1_judge
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("next-btn"));

    // Pause 1: caption-free choices -> pick wise -> advance to s2_rain_prank (raindrops + RAIN!)
    const choiceTray = await waitFor(() => screen.queryByTestId("choice-tray"), "pause 1 choice tray");
    assert(choiceTray.textContent?.trim() === "", "choice tray must stay caption-free");
    clickAndFlush(screen.getByTestId("choice-not_good"));
    clickAndFlush(screen.getByTestId("next-btn"));
    assert(
      screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "raindrops",
      "expected raindrops atmosphere in s2_rain_prank",
    );
    assert(
      screen.getByTestId("word-pop").textContent?.includes("RAIN!"),
      "expected RAIN! WordPop in s2_rain_prank",
    );

    // Advance p2_empathy -> pick upset -> s3_twilight_stripes (fireflies + TIGER!)
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("choice-upset"));
    clickAndFlush(screen.getByTestId("next-btn"));
    assert(
      screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "fireflies",
      "expected fireflies atmosphere in s3_twilight_stripes",
    );
    assert(
      screen.getByTestId("word-pop").textContent?.includes("TIGER!"),
      "expected TIGER! WordPop in s3_twilight_stripes",
    );

    // Advance p3_predict -> stay_put -> s4_branch_wait -> s4_dusk_meet -> p4_decide
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("choice-stay_put"));
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("next-btn"));

    // Tricky 2-beat uh-oh chain -> Rewind Crank -> spin back to p4_decide
    clickAndFlush(screen.getByTestId("choice-blame_bird"));
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("next-btn"));
    const crank = await waitFor(() => screen.queryByTestId("rewind-crank"), "rewind crank");
    clickAndFlush(crank);
    const tellTruth = await waitFor(() => screen.queryByTestId("choice-tell_truth"), "restored p4_decide");

    // Pick wise -> s5_honest -> s6_sunrise_feast (petals) -> Curtain Call
    clickAndFlush(tellTruth);
    clickAndFlush(screen.getByTestId("next-btn"));
    clickAndFlush(screen.getByTestId("next-btn"));
    assert(
      screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "petals",
      "expected petals atmosphere in s6_sunrise_feast",
    );
    clickAndFlush(screen.getByTestId("next-btn"));
    assert(screen.getByTestId("curtain-call") !== null, "expected curtain call celebration");
  } finally {
    cleanup();
  }
}

await run();
