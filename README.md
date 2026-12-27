# aadhyaa-learning

Kindergarten learning activities and resources for Aadhyaa.

## North Star

`aadhyaa-learning` is a playful, Blood-powered web game built specifically for 4-year-old Aadhyaa to explore foundational kindergarten concepts at her own pace. Compiled from Blood to WebAssembly for smooth, offline-friendly browser and tablet play, the experience is designed around curiosity, tactile interaction, and gentle positive reinforcement—free from ads, clutter, or distracting dark patterns.

Learning happens across imaginative, interactive worlds—sailing on **ships**, exploring an **island**, visiting a bustling **city**, and blasting off into **space**. Each location hosts bite-sized, visual mini-games that turn everyday early-learning milestones into fun adventures rather than drills.

The curriculum spans core Pre-K and Kindergarten skills: recognizing **alphabets**, practicing **phonics** and letter sounds, building **sight word** fluency, **filling in missing words from pictures**, and developing early numeracy through **numbers**, counting, **addition**, and **subtraction**.

## Letter Cove

[`letter_cove/`](letter_cove) is the first game. A start menu offers short activities, each set in its own world:

- **Reading:** letter sounds, words that start with a sound, building and decoding words, heart words, and picture stories.
- **Math:** counting on a grid, number rods in a rocket, patterns, and adding and comparing with dinosaurs.

The rules of the game are written in Blood and run as WebAssembly. JavaScript draws the scenes, plays sound, and reads input. Pictures and recordings load only when they are needed.

### Build, play, and test

You need [Buck2](https://buck2.build), `cargo` and `wasm-ld` (both come with a [rustup](https://rustup.rs) toolchain). `web_test` also needs Node, and `browser_test` needs Google Chrome. The first build downloads the Blood compiler and builds the bundler, which takes a few minutes.

```sh
buck2 build //letter_cove:app        # the finished site
buck2 run //letter_cove:dev          # play at http://127.0.0.1:4173, reloading after edits
buck2 test //letter_cove:            # every test
```

To play from another device on your network, run `buck2 run //letter_cove:dev -- --host 0.0.0.0 --port 8080`.

| Test | Checks |
|---|---|
| `cove_sim_test` | The game rules, in Blood |
| `web_test` | That JavaScript and Blood agree, and that every picture and recording exists |
| `browser_test` | That the game starts and its activities run in Chrome |

If Node or Chrome is not on your `PATH`, create `.buckconfig.local` with `[rolldown]` and `node = /path/to/node`, and set `ROLLDOWN_BROWSER` to your browser.

The build rules come from [rules-blood](https://github.com/ravi-upadhyay-pi/rules-blood) and [rules-rolldown](https://github.com/ravi-upadhyay-pi/rules-rolldown), at the versions named in `.buckconfig`.
