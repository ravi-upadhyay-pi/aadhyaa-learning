# aadhyaa-learning

Calm, ad-free early-learning web games and interactive stories for 4-year-old Aadhyaa, built in pure TypeScript, Solid v2, CSS Modules, and Buck2 for desktop browsers and older iPads (iPadOS 15.8 / Safari 15.6).

## Games

Deployed together beneath the root launcher ([`site/`](site)):

- **[`storytime_theater/`](storytime_theater)** (`/storytime_theater/`): Cardboard Puppet Theater with 8 multi-scene interactive adventures across 10 handcrafted cardboard diorama locations, 16 tappable props, 5 dynamic weather atmospheres, 100% caption-free illustrated choices, interactive Rewind Crank, and animated English/Kannada pop words (`Noto Sans Kannada`).
- **[`letter_cove/`](letter_cove)** (`/letter_cove/`): 12 phonics, reading, and early-math activities — *Sound Safari*, *Spell the Word*, *Missing Letter*, *Read & Match*, *Heart Words*, *Story Spotter*, *Star Counting*, *Rocket Bonds*, *Dino Compare*, *Pattern Train*, *Fish Splash*, and *Story Math* — backed by 118 phoneme/word/number recordings, a clutter-free gameplay HUD, tappable Barnaby help companions, and Home-screen Parent Settings.
- **[`ui/`](ui)** (`@aadhyaa/ui`): Shared Solid v2 UI primitives (`IconButton`, `StageHud`, `HelperAvatar`, `ChoiceTile`, `PictureCard`, `ConfettiBurst`, unified `Icons`) and Safari 15.6-safe design tokens reused by both apps.

## Build, play, and test

Requirements: [Buck2](https://buck2.build), Node 24+, and Google Chrome (`browser_test`). Build rules come from [rules-rolldown](https://github.com/ravi-upadhyay-pi/rules-rolldown), [rolldown-plugin-solid](https://github.com/ravi-upadhyay-pi/rolldown-plugin-solid), and [third-party](https://github.com/ravi-upadhyay-pi/third-party) pinned in `.buckconfig`.

```sh
buck2 build //:site                  # assembled launcher + /letter_cove/ + /storytime_theater/
buck2 run //storytime_theater:dev    # play Storytime Theater with live reload
buck2 run //letter_cove:dev          # play Letter Cove with live reload
buck2 test //...                     # run all engine, @solidjs/testing-library, and Chrome tests
```

To play from an iPad on your local network:

```sh
buck2 run //letter_cove:dev -- --host 0.0.0.0 --port 8080
```
