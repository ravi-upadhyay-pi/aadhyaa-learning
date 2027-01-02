load("@rules_rolldown//rules:defs.weld", rolldown)
load("//:site.weld", site)

// Shared word lists, stories, glyphs, pictures, and world ids.
rolldown.rolldown_lib(
    name: "shared",
    srcs: glob(["shared/*.ts"]),
    visibility: ["PUBLIC"],
)

// Recorded voices, synthesized digraphs, and world ambience.
rolldown.rolldown_lib(
    name: "sound",
    srcs: glob(["sound/*.ts"]),
    tsconfig: "//core:dom",
    visibility: ["PUBLIC"],
    deps: [
        ":shared",
        "//core:core",
    ],
)

// Pure TypeScript game engine, round generators, session state, and narration.
rolldown.rolldown_lib(
    name: "engine",
    srcs: glob(["engine/*.ts"]),
    visibility: ["PUBLIC"],
    deps: [
        ":shared",
        ":sound",
        "//core:core",
    ],
)

// Modular Solid v2 UI shell, controller, components, and 12 activity boards.
rolldown.rolldown_lib(
    name: "ui",
    srcs: glob([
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
    exports: { ".": "index.ts" },
    module_name: "@aadhyaa/letter_cove_ui",
    platforms: ["browser"],
    // Compiles Solid v2 JSX with reactive transforms and bundles into one reusable library artifact.
    plugins: ["@rolldown_plugin_solid//:solid"],
    prebundle: true,
    visibility: ["PUBLIC"],
    deps: [
        ":engine",
        ":shared",
        ":sound",
        "//core:core",
        "//ui:ui",
        "//:npm_solid_web",
        "//:npm_solid_js",
    ],
)

const ASSET_SRCS = glob([
    "audio/*.json",
    "audio/**/*.mp3",
    "img/**/*.webp",
])

// Packages all Letter Cove WebP images and MP3 recordings into one servable directory.
site.asset_dir(
    name: "assets",
    srcs: ASSET_SRCS,
    visibility: ["PUBLIC"],
)

// Mount packaged media assets at the test server root and WASM TTS assets under `./tts/`.
const TEST_STATIC_NAMES = [
    ".",
    "tts",
]
const TEST_STATIC_FILES = [
    ":assets",
    "//tts:assets",
]

rolldown.rolldown_test(
    name: "voice_queue_test",
    srcs: ["tests/voice_queue.test.ts"],
    // Associate internal sibling targets so tests can import relative source modules directly.
    associates: [
        ":shared",
        ":sound",
    ],
    env: "node",
    tsconfig: "//core:dom",
    types: ["//:npm_types_node"],
    deps: ["//core:core"],
)

rolldown.rolldown_test(
    name: "adaptive_test",
    srcs: ["tests/adaptive.test.ts"],
    associates: [
        ":engine",
        ":shared",
    ],
    env: "node",
    types: ["//:npm_types_node"],
)

rolldown.rolldown_test(
    name: "engine_test",
    srcs: ["tests/engine.test.ts"],
    associates: [
        ":engine",
        ":shared",
        ":sound",
    ],
    env: "node",
    types: ["//:npm_types_node"],
)

rolldown.rolldown_test(
    name: "sound_browser_test",
    srcs: ["tests/sound.browser.test.ts"],
    associates: [
        ":shared",
        ":sound",
    ],
    env: "browser",
    static_names: TEST_STATIC_NAMES,
    static_files: TEST_STATIC_FILES,
)

// Fast DOM component tests in happy-dom; associates gives direct access to :engine helpers.
rolldown.rolldown_test(
    name: "ui_dom_test",
    srcs: ["tests/ui.dom.test.tsx"],
    associates: [":engine"],
    env: "happy-dom",
    plugins: ["@rolldown_plugin_solid//:solid"],
    deps: [
        ":ui",
        "//core:core",
        "//:npm_solid_testing_library",
        "//:npm_solid_js",
    ],
)

// Real Chrome integration test serving live WebP/MP3/TTS assets alongside the Solid UI.
rolldown.rolldown_test(
    name: "browser_test",
    srcs: ["tests/cove.browser.test.tsx"],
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
