load("@rules_rolldown//:defs.bzl", "rolldown_bundle", "rolldown_lib", "rolldown_test")
load("//:site.bzl", "OLDEST_BROWSER")

# Unified Home screen, reactive context provider, router, and migrated storage.
rolldown_lib(
    name = "ui",
    srcs = [
        "App.tsx",
        "AppContext.tsx",
        "HomeScreen.tsx",
        "HomeScreen.module.css",
        "router.ts",
        "storage.ts",
    ],
    exports = {
        ".": "App.tsx",
        "./router": "router.ts",
        "./storage": "storage.ts",
    },
    module_name = "@aadhyaa/app",
    platforms = ["browser"],
    # Compiles Solid v2 JSX with reactive transforms and pre-bundles into one reusable artifact.
    plugins = ["@rolldown_plugin_solid//:solid"],
    prebundle = True,
    visibility = ["PUBLIC"],
    deps = [
        "//core:core",
        "//letter_cove:ui",
        "//storytime_theater:ui",
        "//ui:ui",
        "@third_party_npm//npm/scopes/solidjs/web/2.0.6:web",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

# Browser entry point mounting `<App />` into index.html's `#app` element.
rolldown_lib(
    name = "web",
    srcs = ["main.tsx"],
    exports = {".": "main.tsx"},
    platforms = ["browser"],
    plugins = ["@rolldown_plugin_solid//:solid"],
    visibility = ["PUBLIC"],
    deps = [
        ":ui",
        "@third_party_npm//npm/scopes/solidjs/web/2.0.6:web",
    ],
)

# Mount PWA metadata plus Letter Cove, Storytime, and WASM TTS directories at root.
STATIC_FILES = {
    "apple-touch-icon.png": "apple-touch-icon.png",
    "index.html": "index.html",
    "manifest.json": "manifest.json",
    "cove": "//letter_cove:assets",
    "stories": "//storytime_theater:assets",
    "tts": "//tts:assets",
}

# Minified production root SPA bundle targeting Safari 15.6+ for GitHub Pages.
# Also `weld run //app:app_dev` and `weld run //app:app_dev_watch`.
rolldown_bundle(
    name = "app",
    entries = {"app": ":web"},
    minify = True,
    static_files = STATIC_FILES,
    target = OLDEST_BROWSER,
    visibility = ["PUBLIC"],
)

# Fast Happy DOM suite checking Home filtering, navigation, Parent Settings, and legacy storage migration.
rolldown_test(
    name = "ui_dom_test",
    srcs = ["tests/app.dom.test.tsx"],
    env = "happy-dom",
    plugins = ["@rolldown_plugin_solid//:solid"],
    deps = [
        ":ui",
        "//core:core",
        "//storytime_theater:ui",
        "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

# Real Chrome integration test serving full Storytime, Letter Cove, and TTS static assets.
rolldown_test(
    name = "browser_test",
    srcs = ["tests/app.browser.test.tsx"],
    env = "browser",
    plugins = ["@rolldown_plugin_solid//:solid"],
    static_files = STATIC_FILES,
    deps = [
        ":ui",
        "//core:core",
        "//storytime_theater:ui",
        "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)
