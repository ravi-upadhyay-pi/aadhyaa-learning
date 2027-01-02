load("@rules_rolldown//rules:defs.weld", rolldown)
load("//:site.weld", site)

// Unified Home screen, reactive context provider, router, and migrated storage.
rolldown.rolldown_lib(
    name: "ui",
    srcs: [
        "App.tsx",
        "AppContext.tsx",
        "HomeScreen.tsx",
        "HomeScreen.module.css",
        "router.ts",
        "storage.ts",
    ],
    exports: {
        ".": "App.tsx",
        "./router": "router.ts",
        "./storage": "storage.ts",
    },
    module_name: "@aadhyaa/app",
    platforms: ["browser"],
    // Compiles Solid v2 JSX with reactive transforms and pre-bundles into one reusable artifact.
    plugins: ["@rolldown_plugin_solid//:solid"],
    prebundle: true,
    visibility: ["PUBLIC"],
    deps: [
        "//core:core",
        "//letter_cove:ui",
        "//storytime_theater:ui",
        "//ui:ui",
        "//:npm_solid_web",
        "//:npm_solid_js",
    ],
)

// Browser entry point mounting `<App />` into index.html's `#app` element.
rolldown.rolldown_lib(
    name: "web",
    srcs: ["main.tsx"],
    exports: { ".": "main.tsx" },
    platforms: ["browser"],
    plugins: ["@rolldown_plugin_solid//:solid"],
    visibility: ["PUBLIC"],
    deps: [
        ":ui",
        "//:npm_solid_web",
    ],
)

// Mount PWA metadata plus Letter Cove, Storytime, and WASM TTS directories at root.
const STATIC_NAMES = [
    "apple-touch-icon.png",
    "index.html",
    "manifest.json",
    "cove",
    "stories",
    "tts",
]
const STATIC_FILES = [
    "apple-touch-icon.png",
    "index.html",
    "manifest.json",
    "//letter_cove:assets",
    "//storytime_theater:assets",
    "//tts:assets",
]

// Minified production root SPA bundle targeting Safari 15.6+ for GitHub Pages.
// Also `weld run //app:app_dev` and `weld run //app:app_dev_watch`.
rolldown.rolldown_bundle(
    name: "app",
    entry_names: ["app"],
    entries: [":web"],
    minify: true,
    static_names: STATIC_NAMES,
    static_files: STATIC_FILES,
    target: site.OLDEST_BROWSER,
    visibility: ["PUBLIC"],
)

// Fast Happy DOM suite checking Home filtering, navigation, Parent Settings, and legacy storage migration.
rolldown.rolldown_test(
    name: "ui_dom_test",
    srcs: ["tests/app.dom.test.tsx"],
    env: "happy-dom",
    plugins: ["@rolldown_plugin_solid//:solid"],
    deps: [
        ":ui",
        "//core:core",
        "//storytime_theater:ui",
        "//:npm_solid_testing_library",
        "//:npm_solid_js",
    ],
)

// Real Chrome integration test serving full Storytime, Letter Cove, and TTS static assets.
rolldown.rolldown_test(
    name: "browser_test",
    srcs: ["tests/app.browser.test.tsx"],
    env: "browser",
    plugins: ["@rolldown_plugin_solid//:solid"],
    static_names: STATIC_NAMES,
    static_files: STATIC_FILES,
    deps: [
        ":ui",
        "//core:core",
        "//storytime_theater:ui",
        "//:npm_solid_testing_library",
        "//:npm_solid_js",
    ],
)
