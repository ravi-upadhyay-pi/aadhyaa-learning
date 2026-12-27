import assert from "node:assert/strict";
import test from "node:test";
import { createComponent, flush } from "solid-js";
import { render } from "@solidjs/web";
import { TheaterApp } from "@aadhyaa/storytime_ui";
import { TheaterAudio } from "../audio/sound";
import type { StoryCatalog, StoryDef } from "../model/types";

const FIXTURE_CATALOG: StoryCatalog = {
  schema_version: 1,
  host: "barnaby",
  puppet_reactions: { milo: "Hi!" },
  stories: [
    {
      id: "demo",
      title: "Demo Story",
      theme_color: "#e67e22",
      backdrop: "bg_hillside",
      hero_puppet: "milo",
      co_puppet: "stripes",
      prop_icon: "prop_melon_basket",
      spoken_title: "Demo!",
    },
  ],
};

const FIXTURE_STORY: StoryDef = {
  schema_version: 1,
  id: "demo",
  title: "Demo Story",
  preload: { backdrops: ["bg_hillside"], puppets: ["milo"], props: ["prop_melon_basket"] },
  entry: "b1",
  nodes: {
    b1: {
      kind: "beat",
      backdrop: "bg_hillside",
      speaker: "milo",
      text: "Tiger!",
      word_pop: { text: "TIGER!", kn: "ಹುಲಿ!", style: "burst", slot: 1 },
      stage: {
        props: [{ id: "prop_melon_basket", slot: 2 }],
        puppets: [{ id: "milo", slot: 1, motion: "enter_pop" }],
      },
      next: "p1",
    },
    p1: {
      kind: "pause",
      pause_kind: "decide",
      prompt: "What should Milo do?",
      choices: [
        {
          id: "tricky",
          outcome: "tricky_rewind",
          spoken: "Hide!",
          art: { badge: "badge_not_good", puppet: "milo_worried" },
          uhoh_node: "uhoh",
        },
        {
          id: "wise",
          outcome: "wise",
          spoken: "Tell truth!",
          art: { badge: "badge_good", puppet: "milo" },
          reply: "Bravo!",
          next: "end",
        },
      ],
    },
    uhoh: {
      kind: "beat",
      speaker: "narrator",
      text: "Oops!",
      stage: { puppets: [{ id: "milo", slot: 1, expr: "worried", motion: "wobble_uhoh" }] },
      rewind_to: "p1",
    },
    end: {
      kind: "curtain_call",
      takeaway_rhyme: "Great job!",
    },
  },
};

test("TheaterApp renders WordPop, caption-free choices, Rewind Crank, and Curtain Call", async () => {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const audio = new TheaterAudio();
  audio.setEnabled(false);

  const dispose = render(
    () =>
      createComponent(TheaterApp, {
        initialCatalog: FIXTURE_CATALOG,
        initialStory: FIXTURE_STORY,
        audio,
      }),
    root,
  );

  // Beat 1 shows WordPop and Next button (no text captions!)
  const pop = root.querySelector('[data-testid="word-pop"]');
  assert.equal(pop?.textContent, "TIGER!");

  // Advance to Pause
  (root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement).click();
  flush();
  const choiceTray = root.querySelector('[data-testid="choice-tray"]');
  assert.ok(choiceTray, "choice tray should render");
  assert.equal(choiceTray.textContent?.trim(), "", "choice cards must stay 100% caption-free");

  // Pick tricky choice -> uhoh -> advance -> Rewind Crank
  (root.querySelector('[data-testid="choice-tricky"]') as HTMLButtonElement).click();
  flush();
  (root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement).click();
  flush();
  const crank = root.querySelector('[data-testid="rewind-crank"]') as HTMLButtonElement;
  assert.ok(crank, "rewind crank should appear");
  crank.click();
  flush();

  await new Promise((r) => setTimeout(r, 700));
  flush();

  // Back at pause; pick wise choice -> reply -> Curtain Call
  (root.querySelector('[data-testid="choice-wise"]') as HTMLButtonElement).click();
  flush();
  (root.querySelector('[data-testid="next-btn"]') as HTMLButtonElement).click();
  flush();
  assert.ok(root.querySelector('[data-testid="curtain-call"]'), "curtain call should appear");

  // Return to shelf -> story card shows and Kannada word-lang toggle cycles cleanly
  (root.querySelector('[data-testid="back-to-shelf"]') as HTMLButtonElement).click();
  flush();
  assert.ok(root.querySelector('[data-testid="story-shelf"]'), "shelf should appear");
  const langBtn = root.querySelector('[data-testid="word-lang-toggle"]') as HTMLButtonElement;
  assert.equal(langBtn.textContent, "EN");
  langBtn.click();
  flush();
  assert.equal(langBtn.textContent, "EN + ಕ");
  langBtn.click();
  flush();
  assert.equal(langBtn.textContent, "ಕನ್ನಡ");

  dispose();
  root.remove();
});
