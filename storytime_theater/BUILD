load("@rules_rolldown//:defs.bzl", "rolldown_lib", "rolldown_test")
load("//:site.bzl", "asset_dir")

# Pure TypeScript story graph state machine, validator, and actor/prop transition diffing.
rolldown_lib(
    name = "model",
    srcs = glob(["model/*.ts"]),
    visibility = ["PUBLIC"],
    deps = ["//core:core"],
)

# Pre-baked clip playback, Web Speech voice profiles, and effects routed through @aadhyaa/core.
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

# Modular Solid v2 living-storyboard UI, persistent stage layers, and controller.
rolldown_lib(
    name = "ui",
    srcs = glob([
        "components/*.tsx",
        "components/*.module.css",
        "components/stage/*.tsx",
        "components/stage/*.ts",
        "components/stage/*.module.css",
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

# Pre-baked 10-voice MP3 cast, WebP stage/puppet/prop artwork, and Living Storyboard v2 JSON packs.
ASSET_SRCS = glob([
    "audio/*.json",
    "audio/**/*.mp3",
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

# Node suite validating story graph integrity and state transitions across all story JSON packs.
rolldown_test(
    name = "engine_test",
    srcs = ["tests/engine.test.ts"],
    # Associate :model so tests import internal engine helpers directly.
    associates = [":model"],
    env = "node",
    static_files = {file: file for file in ASSET_SRCS},
    types = ["@third_party_npm//npm/scopes/types/node/24.19.5:node"],
    deps = ["//core:core"],
)

# Fast Happy DOM component suite verifying stage transitions, Pause choices, and Rewind flow.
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

# Real Chrome integration test serving live story artwork, baked audio, and TTS assets.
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
