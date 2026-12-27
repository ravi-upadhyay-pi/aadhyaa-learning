import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import {
  ChoiceBadgeSvg,
  ChoiceTile,
  CloseIcon,
  ConfettiBurst,
  CrankWheelSvg,
  DinoEggIcon,
  GearIcon,
  HeartIcon,
  HelperAvatar,
  HomeIcon,
  IconButton,
  NextIcon,
  PictureCard,
  ReplayIcon,
  SpeakerIcon,
  StageHud,
  StarIcon,
  resolveChoiceState,
} from "@aadhyaa/ui";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function runTest(name: string, body: () => void): void {
  try {
    body();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${name}: ${detail}`);
  } finally {
    cleanup();
  }
}

runTest("IconButton_withHref_rendersLink", () => {
  // Arrange + Act: render IconButton with href
  render(() => (
    <IconButton href="../" aria-label="Back to launcher" testId="launcher-link">
      <HomeIcon />
    </IconButton>
  ));

  // Assert: renders anchor pointing to href
  const link = screen.getByTestId("launcher-link");
  assert(link.tagName === "A", `expected <a>, got <${link.tagName}>`);
  assert(link.getAttribute("href") === "../", "unexpected href attribute");
  assert(link.getAttribute("aria-label") === "Back to launcher", "missing aria-label");
});

runTest("IconButton_clicked_invokesOnClick", () => {
  // Arrange: render clickable IconButton
  let clicks = 0;
  render(() => (
    <IconButton aria-label="Play next" tone="gold" size="lg" pulse onClick={() => clicks++}>
      <NextIcon />
    </IconButton>
  ));

  // Act: click the button
  fireEvent.click(screen.getByRole("button", { name: "Play next" }));

  // Assert: click handler fired once
  assert(clicks === 1, `expected 1 click, got ${clicks}`);
});

runTest("StageHud_withoutCenterSlot_rendersOnlyHomeAndReplay", () => {
  // Arrange: mount StageHud with no center slot
  let homeTaps = 0;
  let replayTaps = 0;
  render(() => (
    <StageHud
      homeLabel="Back to games"
      homeTestId="cove-home-btn"
      replayTestId="cove-replay-btn"
      onHome={() => homeTaps++}
      onReplay={() => replayTaps++}
    />
  ));

  // Act: tap both HUD controls
  const buttons = screen.getAllByRole("button");
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  fireEvent.click(screen.getByTestId("cove-replay-btn"));

  // Assert: exactly 2 clutter-free buttons and both callbacks invoked
  assert(buttons.length === 2, `expected 2 HUD buttons, got ${buttons.length}`);
  assert(homeTaps === 1, "home callback did not fire");
  assert(replayTaps === 1, "replay callback did not fire");
});

runTest("StageHud_withCenterSlot_rendersProgress", () => {
  // Arrange + Act: mount StageHud with overlay and center progress bar
  render(() => (
    <StageHud
      overlay
      homeTestId="home-btn"
      replayTestId="replay-voice-btn"
      center={<div data-testid="progress-slot">50%</div>}
      onHome={() => {}}
      onReplay={() => {}}
    />
  ));

  // Assert: center slot and both buttons render
  assert(screen.getByTestId("progress-slot").textContent === "50%", "missing center slot");
  assert(screen.getByTestId("home-btn") !== null, "missing home button");
  assert(screen.getByTestId("replay-voice-btn") !== null, "missing replay button");
});

runTest("HelperAvatar_tapped_invokesCallbackAndTriggersHop", () => {
  // Arrange: render HelperAvatar in corner-free mode
  let taps = 0;
  render(() => (
    <HelperAvatar
      src="./barnaby.webp"
      label="Tap Barnaby for help"
      testId="barnaby-helper"
      onTap={() => taps++}
    />
  ));
  const avatar = screen.getByTestId("barnaby-helper");
  assert(avatar.getAttribute("data-hopping") === null, "should not hop on initial mount");
  assert(avatar.getAttribute("data-visible") === "true", "should default to visible");

  // Act: tap the helper avatar and flush reactive updates
  fireEvent.click(avatar);
  flush();

  // Assert: callback fired and hopping state activated
  assert(taps === 1, `expected 1 tap, got ${taps}`);
  assert(avatar.getAttribute("data-hopping") === "true", "expected data-hopping=true after tap");
});

runTest("ChoiceTile_resolveChoiceState_prioritizesPlacedSolvedWrongHint", () => {
  // Arrange + Act + Assert: verify state precedence
  assert(
    resolveChoiceState({ isTarget: true, isWrong: true, solved: true, misses: 3, placed: true }) === "placed",
    "placed must win over all states",
  );
  assert(
    resolveChoiceState({ isTarget: true, isWrong: true, solved: true, misses: 3 }) === "solved",
    "solved target must return solved",
  );
  assert(
    resolveChoiceState({ isTarget: false, isWrong: true, solved: false, misses: 2 }) === "wrong",
    "wrong flag must return wrong",
  );
  assert(
    resolveChoiceState({ isTarget: true, solved: false, misses: 2 }) === "hint",
    "2+ misses on unsolved target must return hint",
  );
  assert(
    resolveChoiceState({ isTarget: true, solved: false, misses: 1 }) === "idle",
    "fewer than 2 misses must stay idle",
  );
});

runTest("ChoiceTile_hintState_setsDataStateAndSelectsOnClick", () => {
  // Arrange: render ChoiceTile in hint state
  let selected = 0;
  render(() => (
    <ChoiceTile
      variant="wood"
      state="hint"
      correct
      testId="choice-a"
      aria-label="Letter A"
      onSelect={() => selected++}
    >
      <span>A</span>
    </ChoiceTile>
  ));

  // Act: select tile
  const tile = screen.getByTestId("choice-a");
  fireEvent.click(tile);

  // Assert: semantic state attributes and click callback
  assert(tile.getAttribute("data-state") === "hint", "expected data-state=hint");
  assert(tile.getAttribute("data-correct") === "true", "expected data-correct=true");
  assert(selected === 1, `expected 1 selection, got ${selected}`);
});

runTest("PictureCard_withoutOnClick_rendersStaticFrame", () => {
  // Arrange + Act: render static PictureCard without onClick
  render(() => (
    <PictureCard src="./cat.webp" alt="Cat" fit="contain" aspect="square" testId="pic-static" />
  ));

  // Assert: renders non-interactive div containing image
  const frame = screen.getByTestId("pic-static");
  assert(frame.tagName === "DIV", `expected <div>, got <${frame.tagName}>`);
  const img = frame.querySelector("img");
  assert(img?.getAttribute("src") === "./cat.webp", "missing image src");
});

runTest("PictureCard_withOnClick_rendersInteractiveButton", () => {
  // Arrange: render clickable PictureCard with caption
  let clicks = 0;
  render(() => (
    <PictureCard
      src="./reef.webp"
      fit="cover"
      aspect="landscape"
      accent="#0284c7"
      caption="Sound Safari"
      aria-label="Sound Safari"
      testId="pic-btn"
      onClick={() => clicks++}
    />
  ));

  // Act: click the card button
  const card = screen.getByTestId("pic-btn");
  fireEvent.click(card);

  // Assert: renders button, caption, and fires callback
  assert(card.tagName === "BUTTON", `expected <button>, got <${card.tagName}>`);
  assert(card.textContent === "Sound Safari", "missing caption text");
  assert(clicks === 1, `expected 1 click, got ${clicks}`);
});

runTest("ConfettiBurst_whenActive_rendersConfiguredPieceCount", () => {
  // Arrange: mount inactive ConfettiBurst
  const [active, setActive] = createSignal(false);
  render(() => <ConfettiBurst active={active()} shape="stars" count={12} loop />);
  assert(screen.queryByTestId("confetti-burst") === null, "inactive confetti should render nothing");

  // Act: activate confetti and flush
  setActive(true);
  flush();

  // Assert: renders exact piece count with star shape
  const burst = screen.getByTestId("confetti-burst");
  assert(burst.getAttribute("data-shape") === "stars", "expected stars shape");
  assert(burst.querySelectorAll('[data-confetti-piece="true"]').length === 12, "expected 12 pieces");
});

runTest("Icons_allUnifiedIcons_renderAccessibleSvgs", () => {
  // Arrange + Act: render every unified icon exported from @aadhyaa/ui
  const { container } = render(() => (
    <div>
      <HomeIcon />
      <SpeakerIcon />
      <SpeakerIcon muted />
      <GearIcon />
      <CloseIcon />
      <StarIcon />
      <StarIcon filled />
      <ReplayIcon />
      <NextIcon />
      <HeartIcon />
      <DinoEggIcon />
      <CrankWheelSvg />
      <ChoiceBadgeSvg name="badge_good" />
      <ChoiceBadgeSvg name="badge_not_good" />
      <ChoiceBadgeSvg name="emo_happy" />
      <ChoiceBadgeSvg name="unknown" />
    </div>
  ));

  // Assert: all 16 SVG icons render with aria-hidden="true"
  const svgs = container.querySelectorAll("svg");
  assert(svgs.length === 16, `expected 16 SVGs, got ${svgs.length}`);
  for (const svg of Array.from(svgs)) {
    assert(svg.getAttribute("aria-hidden") === "true", "decorative icon missing aria-hidden");
  }
});
