# aadhyaa-learning

Calm, ad-free early-learning web games for 4-year-old Aadhyaa, built with Blood WebAssembly, TypeScript, and Buck2 for desktop browsers and older iPads (iPadOS 15.8 / Safari 15.6).

## Letter Cove

[`letter_cove/`](letter_cove) is the first game, deployed at `/letter_cove/` beneath the root launcher ([`site/`](site)):

- **Reading & Letters:** Coral Reef (*Letter Sounds*, *Starts With*), Toy City (*Spell Words*, *Missing Letter*), and Storybook Village (*Read Words*, *Sight Words*, *Story Spotter*).
- **Numbers & Logic:** Moonbase (*Count Stars*, *Number Blocks*), Dino Valley (*Patterns*, *Dino Math*, *Story Math*), plus the *Critter Sanctuary*.

Game state, progression, hints, and responsive stage geometry live in Blood (`letter_cove/rules/`) compiled to `cove.wasm` with `-mno-simd128` (no WASM SIMD128 instructions). The TypeScript web shell renders the 2.5D illustrated scenes, plays voice clips and Web Audio effects, and translates pointer/touch input into requests. Images and audio clips load lazily on demand.

| Folder | Role |
|---|---|
| `site/` | Root multi-game launcher page |
| `letter_cove/rules/` | Blood game engine, responsive layout math, and Blood tests |
| `letter_cove/shared/` | WASM memory bridge, word/story tables, glyphs, tiles, storage |
| `letter_cove/sound/` | Voice queue, MP3 clip loader, Web Audio effects, and biome ambience |
| `letter_cove/stage/` | 2.5D layered backdrops, interactive help characters, carriers, and sanctuary |
| `letter_cove/hud/` | Start menu, activity boards, top controls, and Grown-Up Harbor settings |
| `letter_cove/game/` | Action dispatch, narrator phrases, request queue, and local progress save |
| `letter_cove/styles/` | Modular Safari 15.6-safe stylesheets |
| `letter_cove/tests/` | Node parity/compatibility/unit tests and headless Chrome browser tests |

Each `requestAnimationFrame` steps the Blood engine, reads changed state into the HUD, dispatches narrator speech and stage animations, and lays out DOM elements from Blood's `cove_stage_layout`. Every TypeScript library is type-checked strictly with `tsrs`, and `web_test` verifies Blood↔TypeScript parity as well as zero WASM SIMD opcodes and zero RegExp lookbehinds for Safari 15.6.

## Build, play, and test

Requirements: [Buck2](https://buck2.build), Rust (`cargo` + LLVM `wasm-ld` via [rustup](https://rustup.rs)), Node 22+ (`web_test`), and Google Chrome (`browser_test`). The first build downloads the pinned Blood compiler and builds the Rolldown runner.

```sh
buck2 build //:site                  # assembled root launcher + /letter_cove/ site
buck2 run //letter_cove:dev          # play at http://127.0.0.1:4173 with live reload
buck2 test //...                     # run all Blood, Node, and browser tests
```

To play from an iPad or other device on your local network:

```sh
buck2 run //letter_cove:dev -- --host 0.0.0.0 --port 8080
```

| Test | Scope |
|---|---|
| `//letter_cove:rules_test` | Blood state machine, curriculum progression, and multi-viewport layout bounds |
| `//letter_cove:web_test` | Blood↔TypeScript table parity, zero-SIMD WASM & zero-lookbehind guards, narrator coverage, voice queue, saving, and asset checks |
| `//letter_cove:browser_test` | End-to-end Chrome gameplay across all 12 activities, touch hitboxes (`elementFromPoint`), and Web Audio playback |

If Node or Chrome is not on your `PATH`, add `[rolldown]` `node = /path/to/node` to `.buckconfig.local` and set `ROLLDOWN_BROWSER`. Build rules come from [rules-blood](https://github.com/ravi-upadhyay-pi/rules-blood) and [rules-rolldown](https://github.com/ravi-upadhyay-pi/rules-rolldown) pinned in `.buckconfig`.
