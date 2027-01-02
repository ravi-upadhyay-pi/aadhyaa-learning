# aadhyaa-learning

Calm, ad-free early-learning web games and interactive stories for 4-year-old Aadhyaa, built in pure TypeScript, Solid v2, CSS Modules, and Weld for desktop browsers and older iPads (iPadOS 15.8 / Safari 15.6).

## Unified App Structure

Deployed as a single root SPA (**Aadhyaa's World**, [`app/`](app)) with zero-bundle redirects at `/letter_cove/` and `/storytime_theater/`:

- **[`app/`](app)**: Single unified Home screen showcasing **Stories** (4 branching adventures), **Reading & Letters** (6 games), and **Numbers & Logic** (6 games), backed by one shared Web Audio mixer, one `localStorage` store (`aadhyaa_learning_v2` with automatic legacy migration), unified Parent Settings, and `?story=` / `?activity=` / `?lang=` URL routing.
- **[`storytime_theater/`](storytime_theater)**: Full-screen interactive storybook player (`@aadhyaa/storytime_ui`) with four 52-scene branching moral stories, responsive WebP backgrounds, multi-posture character choreography, visual effects, caption-free stage, and Option E audio-synced word pop-ins (`CVC`, `Sight`, and spoken Latin-only `Kannada` in bundled `Fredoka`).
- **[`letter_cove/`](letter_cove)**: Phonics, reading, and early-math activity library (`@aadhyaa/letter_cove_ui`) — *Sound Safari*, *Spell the Word*, *Missing Letter*, *Read & Match*, *Heart Words*, *Story Spotter*, *Star Counting*, *Rocket Bonds*, *Dino Compare*, *Pattern Train*, *Fish Splash*, and *Story Math* — backed by pre-baked phoneme, word, number, and narrator recordings and tappable Barnaby help companions.
- **[`core/`](core)** (`@aadhyaa/core`) & **[`ui/`](ui)** (`@aadhyaa/ui`): Shared Web Audio mixer, clip bank, neural WASM (`mesm-tts`) + Web Speech fallback, procedural foley, storage helpers, and Safari 15.6-safe Solid v2 UI primitives.

## Build, play, and test

Requirements: [Weld](https://github.com/ravi-upadhyay-pi/weld) and Google Chrome (`browser_test`). Build rules and hermetic Rust/Node.js toolchains come from [rules-rolldown](https://github.com/ravi-upadhyay-pi/rules-rolldown), [rolldown-plugin-solid](https://github.com/ravi-upadhyay-pi/rolldown-plugin-solid), [third-party](https://github.com/ravi-upadhyay-pi/third-party), and [third-party-npm](https://github.com/ravi-upadhyay-pi/third-party-npm) pinned in the root `BUILD` file.

```sh
weld build //:site        # assembled root SPA + /cove/, /stories/, /tts/ + legacy redirects
weld run //app:app_dev_watch  # play Aadhyaa's World with live reload
weld test //...           # run all engine, @solidjs/testing-library, and Chrome tests
```

To play from an iPad on your local network:

```sh
weld run //app:app_dev_watch -- --host 0.0.0.0 --port 8080
```
