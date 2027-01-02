load("@rules_rolldown//:defs.bzl", "rolldown_lib", "rolldown_test")
load("//:site.bzl", "asset_dir")

# Pure TypeScript Cinema Storybook v3 state transitions, phrase lookup, and validator.
rolldown_lib(
    name = "model",
    srcs = glob(["model/*.ts"]),
    visibility = ["PUBLIC"],
    deps = ["//core:core"],
)

# Multi-track looping music, pausable narration, drift-free clock, and parallel foley.
rolldown_lib(
    name = "audio",
    srcs = glob(["audio/*.ts"]),
    platforms = ["browser"],
    visibility = ["PUBLIC"],
    deps = [
        ":model",
        "//core:core",
    ],
)

# Full-bleed Cinema Storybook v3 UI, ambient canvas, interactive hotspots, and controller.
rolldown_lib(
    name = "ui",
    srcs = glob([
        "components/*.tsx",
        "components/*.ts",
        "components/*.module.css",
        "controller/*.ts",
    ]) + [
        "App.tsx",
        "App.module.css",
        "index.ts",
    ],
    exports = {".": "index.ts"},
    module_name = "@aadhyaa/storytime_ui",
    platforms = ["browser"],
    # Compiles Solid v2 JSX with reactive transforms and pre-bundles into one reusable library artifact.
    plugins = ["@rolldown_plugin_solid//:solid"],
    prebundle = True,
    visibility = ["PUBLIC"],
    deps = [
        ":audio",
        ":model",
        "//ui:ui",
        "@third_party_npm//npm/scopes/solidjs/web/2.0.6:web",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

# Bespoke multi-style WebP plates, looping stereo music scores, multi-voice scene MP3s, and v3 JSON packs.
ASSET_SRCS = glob([
    "audio/*.json",
    "audio/**/*.mp3",
    "audio_kn/*.mp3",
    "img/**/*.webp",
    "stories/*.json",
])

# Packages Storytime media and JSON storybooks into one servable `./stories` directory.
asset_dir(
    name = "assets",
    srcs = ASSET_SRCS,
    visibility = ["PUBLIC"],
)

TEST_STATIC_FILES = {file: file for file in ASSET_SRCS} | {
    "tts": "//tts:assets",
}

# Node suite validating v3 catalog, story schemas, phrase timings, hotspot bounds, and zero orphan media.
rolldown_test(
    name = "engine_test",
    srcs = ["tests/engine.test.ts"],
    associates = [":model"],
    env = "node",
    static_files = {file: file for file in ASSET_SRCS},
    types = ["@third_party_npm//npm/scopes/types/node/24.19.5:node"],
    deps = ["//core:core"],
)

# Happy DOM unit suite verifying TheaterAudio abort, fade, offset, one-shot, and pitched foley behavior.
rolldown_test(
    name = "sound_test",
    srcs = ["tests/sound.test.ts"],
    associates = [":audio", ":model"],
    env = "happy-dom",
    deps = ["//core:core"],
)

# Fast Happy DOM suite verifying phrase highlight, non-blocking hotspots, exit guard, and finale flow.
rolldown_test(
    name = "ui_dom_test",
    srcs = ["tests/theater.test.tsx"],
    associates = [":audio", ":model"],
    env = "happy-dom",
    plugins = ["@rolldown_plugin_solid//:solid"],
    deps = [
        ":ui",
        "//core:core",
        "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

# Real Chrome integration test serving live v3 artwork, music scores, narration, and layout collision checks.
rolldown_test(
    name = "browser_test",
    srcs = ["tests/theater.browser.test.tsx"],
    env = "browser",
    plugins = ["@rolldown_plugin_solid//:solid"],
    static_files = TEST_STATIC_FILES,
    deps = [
        ":ui",
        "//core:core",
        "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)
