load("@rules_rolldown//:defs.bzl", "rolldown_lib", "rolldown_test")
load("//:site.bzl", "asset_dir")

# Shared word lists, stories, glyphs, pictures, and world ids.
rolldown_lib(
    name = "shared",
    srcs = glob(["shared/*.ts"]),
    visibility = ["PUBLIC"],
)

# Recorded voices, synthesized digraphs, and world ambience.
rolldown_lib(
    name = "sound",
    srcs = glob(["sound/*.ts"]),
    tsconfig = "//core:dom",
    visibility = ["PUBLIC"],
    deps = [
        ":shared",
        "//core:core",
    ],
)

# Pure TypeScript game engine, round generators, session state, and narration.
rolldown_lib(
    name = "engine",
    srcs = glob(["engine/*.ts"]),
    visibility = ["PUBLIC"],
    deps = [
        ":shared",
        ":sound",
        "//core:core",
    ],
)

# Modular Solid v2 UI shell, controller, components, and 12 activity boards.
rolldown_lib(
    name = "ui",
    srcs = glob([
        "boards/*.tsx",
        "boards/*.ts",
        "boards/*.module.css",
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
    module_name = "@aadhyaa/letter_cove_ui",
    platforms = ["browser"],
    # Compiles Solid v2 JSX with reactive transforms and bundles into one reusable library artifact.
    plugins = ["@rolldown_plugin_solid//:solid"],
    prebundle = True,
    visibility = ["PUBLIC"],
    deps = [
        ":engine",
        ":shared",
        ":sound",
        "//core:core",
        "//ui:ui",
        "@third_party_npm//npm/scopes/solidjs/web/2.0.6:web",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

ASSET_SRCS = glob([
    "audio/*.json",
    "audio/**/*.mp3",
    "img/**/*.webp",
])

# Packages all Letter Cove WebP images and MP3 recordings into one servable directory.
asset_dir(
    name = "assets",
    srcs = ASSET_SRCS,
    visibility = ["PUBLIC"],
)

# Mount source media files and WASM TTS assets at the test server root for browser tests.
TEST_STATIC_FILES = {file: file for file in ASSET_SRCS} | {
    "tts": "//tts:assets",
}

rolldown_test(
    name = "voice_queue_test",
    srcs = ["tests/voice_queue.test.ts"],
    # Associate internal sibling targets so tests can import relative source modules directly.
    associates = [
        ":shared",
        ":sound",
    ],
    env = "node",
    tsconfig = "//core:dom",
    types = ["@third_party_npm//npm/scopes/types/node/24.19.5:node"],
    deps = ["//core:core"],
)

rolldown_test(
    name = "adaptive_test",
    srcs = ["tests/adaptive.test.ts"],
    associates = [
        ":engine",
        ":shared",
    ],
    env = "node",
    types = ["@third_party_npm//npm/scopes/types/node/24.19.5:node"],
)

rolldown_test(
    name = "engine_test",
    srcs = ["tests/engine.test.ts"],
    associates = [
        ":engine",
        ":shared",
        ":sound",
    ],
    env = "node",
    types = ["@third_party_npm//npm/scopes/types/node/24.19.5:node"],
)

rolldown_test(
    name = "sound_browser_test",
    srcs = ["tests/sound.browser.test.ts"],
    associates = [
        ":shared",
        ":sound",
    ],
    env = "browser",
    static_files = TEST_STATIC_FILES,
)

# Fast DOM component tests in happy-dom; associates gives direct access to :engine helpers.
rolldown_test(
    name = "ui_dom_test",
    srcs = ["tests/ui.dom.test.tsx"],
    associates = [":engine"],
    env = "happy-dom",
    plugins = ["@rolldown_plugin_solid//:solid"],
    deps = [
        ":ui",
        "//core:core",
        "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

# Real Chrome integration test serving live WebP/MP3/TTS assets alongside the Solid UI.
rolldown_test(
    name = "browser_test",
    srcs = ["tests/cove.browser.test.tsx"],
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
