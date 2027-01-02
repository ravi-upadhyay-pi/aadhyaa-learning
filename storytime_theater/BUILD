load("@rules_rolldown//rules:defs.weld", rolldown)
load("//:site.weld", site)

// Pure TypeScript Cinema Storybook v3 state transitions, phrase lookup, and validator.
rolldown.rolldown_lib(
    name: "model",
    srcs: glob(["model/*.ts"]),
    visibility: ["PUBLIC"],
    deps: ["//core:core"],
)

// Multi-track looping music, pausable narration, drift-free clock, and parallel foley.
rolldown.rolldown_lib(
    name: "audio",
    srcs: glob(["audio/*.ts"]),
    platforms: ["browser"],
    visibility: ["PUBLIC"],
    deps: [
        ":model",
        "//core:core",
    ],
)

// Full-bleed Cinema Storybook v3 UI, ambient canvas, interactive hotspots, and controller.
rolldown.rolldown_lib(
    name: "ui",
    srcs: glob([
        "components/*.tsx",
        "components/*.ts",
        "components/*.module.css",
        "controller/*.ts",
    ]) + [
        "App.tsx",
        "App.module.css",
        "index.ts",
    ],
    exports: { ".": "index.ts" },
    module_name: "@aadhyaa/storytime_ui",
    platforms: ["browser"],
    // Compiles Solid v2 JSX with reactive transforms and pre-bundles into one reusable library artifact.
    plugins: ["@rolldown_plugin_solid//:solid"],
    prebundle: true,
    visibility: ["PUBLIC"],
    deps: [
        ":audio",
        ":model",
        "//ui:ui",
        "//:npm_solid_web",
        "//:npm_solid_js",
    ],
)

// Bespoke multi-style WebP plates, looping stereo music scores, multi-voice scene MP3s, and v3 JSON packs.
const ASSET_SRCS = glob([
    "audio/*.json",
    "audio/**/*.mp3",
    "audio_kn/*.mp3",
    "img/**/*.webp",
    "stories/*.json",
])

// Packages Storytime media and JSON storybooks into one servable `./stories` directory.
site.asset_dir(
    name: "assets",
    srcs: ASSET_SRCS,
    visibility: ["PUBLIC"],
)

const TEST_STATIC_NAMES = [
    ".",
    "tts",
]
const TEST_STATIC_FILES = [
    ":assets",
    "//tts:assets",
]

// Node suite validating v3 catalog, story schemas, phrase timings, hotspot bounds, and zero orphan media.
rolldown.rolldown_test(
    name: "engine_test",
    srcs: ["tests/engine.test.ts"],
    associates: [":model"],
    env: "node",
    static_names: ["."],
    static_files: [":assets"],
    types: ["//:npm_types_node"],
    deps: ["//core:core"],
)

// Happy DOM unit suite verifying TheaterAudio abort, fade, offset, one-shot, and pitched foley behavior.
rolldown.rolldown_test(
    name: "sound_test",
    srcs: ["tests/sound.test.ts"],
    associates: [":audio", ":model"],
    env: "happy-dom",
    deps: ["//core:core"],
)

// Fast Happy DOM suite verifying phrase highlight, non-blocking hotspots, exit guard, and finale flow.
rolldown.rolldown_test(
    name: "ui_dom_test",
    srcs: ["tests/theater.test.tsx"],
    associates: [":audio", ":model"],
    env: "happy-dom",
    plugins: ["@rolldown_plugin_solid//:solid"],
    deps: [
        ":ui",
        "//core:core",
        "//:npm_solid_testing_library",
        "//:npm_solid_js",
    ],
)

// Real Chrome integration test serving live v3 artwork, music scores, narration, and layout collision checks.
rolldown.rolldown_test(
    name: "browser_test",
    srcs: ["tests/theater.browser.test.tsx"],
    env: "browser",
    plugins: ["@rolldown_plugin_solid//:solid"],
    static_names: TEST_STATIC_NAMES,
    static_files: TEST_STATIC_FILES,
    deps: [
        ":ui",
        "//core:core",
        "//:npm_solid_testing_library",
        "//:npm_solid_js",
    ],
)
