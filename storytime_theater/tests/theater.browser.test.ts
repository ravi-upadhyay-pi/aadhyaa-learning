import { createComponent, flush } from "solid-js";
import { render } from "@solidjs/web";
import { TheaterApp } from "@aadhyaa/storytime_ui";

async function waitFor<T>(fn: () => T | null | undefined, label: string): Promise<T> {
  for (let i = 0; i < 60; i++) {
    const val = fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function run(): Promise<void> {
  const root = document.getElementById("root")!;
  const dispose = render(() => createComponent(TheaterApp, {}), root);

  const card = await waitFor(
    () => root.querySelector('[data-testid="story-card-milo_tiger"]') as HTMLButtonElement | null,
    "story shelf cards",
  );
  if (root.querySelectorAll('[data-testid^="story-card-"]').length !== 7) {
    throw new Error("Expected all 7 story cards on shelf");
  }

  // Open Story 1 (Milo and the Striped Tiger!)
  card.click();
  flush();
  const nextBtn = await waitFor(
    () => root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement | null,
    "story beat next button",
  );
  if (nextBtn.getBoundingClientRect().width < 48) {
    throw new Error("Next button too small for toddler tap target");
  }

  // Wait for Milo puppet image to decode cleanly
  const miloImg = await waitFor(
    () => root.querySelector('[data-puppet="milo"] img') as HTMLImageElement | null,
    "milo puppet",
  );
  await waitFor(() => (miloImg.complete && miloImg.naturalWidth > 0 ? true : null), "milo image load");

  // Advance to Pause 1 (judge) -> pick wise -> advance to Beat s2_a -> verify TIGER! WordPop
  nextBtn.click();
  flush();
  (await waitFor(() => root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement, "s1_b")).click();
  flush();
  (await waitFor(() => root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement, "p1")).click();
  flush();

  const choiceNotGood = await waitFor(
    () => root.querySelector('[data-testid="choice-not_good"]') as HTMLButtonElement | null,
    "pause 1 choice",
  );
  choiceNotGood.click();
  flush();
  (await waitFor(() => root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement, "reply next")).click();
  flush();

  const wordPop = await waitFor(
    () => root.querySelector('[data-testid="word-pop"]'),
    "TIGER! WordPop",
  );
  if (!wordPop.textContent?.includes("TIGER!")) {
    throw new Error(`Unexpected WordPop text: ${wordPop.textContent}`);
  }

  dispose();
}

await run();
